// Package invitation: CRUD, drafts, template gating and the transactional publish flow.
package invitation

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

var (
	ErrPaymentRequired         = httpx.NewError(http.StatusPaymentRequired, "PAYMENT_REQUIRED", "Selesaikan pembayaran sebelum menerbitkan undangan")
	ErrCustomPackageOnly       = httpx.NewError(http.StatusForbidden, "PACKAGE_CUSTOM_ONLY", "Paket Desain Sendiri hanya untuk undangan dengan desain sendiri (video atau HTML). Pilih tema Desain Sendiri, atau bayar paket Basic/Premium.")
	ErrCustomMissing           = httpx.NewError(http.StatusUnprocessableEntity, "CUSTOM_DESIGN_MISSING", "Unggah file desain undangan Anda dulu (tab Edit undangan).")
	ErrCustomProcessing        = httpx.NewError(http.StatusConflict, "CUSTOM_DESIGN_PROCESSING", "File desain masih diproses. Tunggu sebentar lalu terbitkan lagi.")
	ErrCustomReview            = httpx.NewError(http.StatusConflict, "CUSTOM_DESIGN_IN_REVIEW", "Desain HTML Anda sedang dicek admin. Anda akan menerima email setelah disetujui, lalu bisa diterbitkan.")
	ErrCustomRejected          = httpx.NewError(http.StatusConflict, "CUSTOM_DESIGN_REJECTED", "Desain HTML ini tidak disetujui admin. Lihat catatannya di tab Edit undangan, perbaiki, lalu unggah ulang.")
	ErrTemplateRequiresPremium = httpx.NewError(http.StatusForbidden, "TEMPLATE_REQUIRES_PREMIUM", "Tema ini khusus Premium Package. Upgrade untuk menerbitkan.")
	ErrRevisionQuotaExceeded   = httpx.NewError(http.StatusConflict, "REVISION_QUOTA_EXCEEDED", "Kuota revisi Basic habis. Upgrade ke Premium untuk revisi tanpa batas.")
	ErrFeatureRequiresPremium  = httpx.NewError(http.StatusForbidden, "FEATURE_REQUIRES_PREMIUM", "Fitur ini khusus Premium Package")
	ErrTemplateUnavailable     = httpx.NewError(http.StatusUnprocessableEntity, "TEMPLATE_UNAVAILABLE", "Tema tidak tersedia")
)

type Invitation struct {
	ID               uuid.UUID  `json:"id"`
	OwnerID          uuid.UUID  `json:"-"`
	Slug             string     `json:"slug"`
	TemplateID       int16      `json:"-"`
	TemplateSlug     string     `json:"template"`
	TemplateTier     string     `json:"template_tier"`
	PackageCode      string     `json:"package"`
	Status           string     `json:"status"`
	IsPrivate        bool       `json:"is_private"`
	PaidAt           *time.Time `json:"paid_at"`
	RevisionsUsed    int        `json:"revisions_used"`
	RevisionLimit    *int       `json:"revision_limit"`
	PublishedVersion int        `json:"published_version"`
	PublishedAt      *time.Time `json:"published_at"`
	EventDate        *time.Time `json:"event_date"`
	ExpiresAt        *time.Time `json:"expires_at"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
	// list extras
	Bride           string `json:"bride,omitempty"`
	Groom           string `json:"groom,omitempty"`
	HasDraftChanges bool   `json:"has_draft_changes"`
	// link changes after the first publish (MaxSlugChanges); changes before it are free
	SlugChanges     int `json:"slug_changes"`
	SlugChangesLeft int `json:"slug_changes_left"`
}

func (i *Invitation) IsPaid() bool { return i.PaidAt != nil }

type Service struct{ db *db.DB }

func NewService(d *db.DB) *Service { return &Service{db: d} }

const selectCols = `i.id, i.owner_id, i.slug, i.template_id, t.slug, t.tier, i.package_code, i.status, i.is_private, i.paid_at,
	i.revisions_used, p.revision_limit, i.published_version, i.published_at, i.event_date, i.expires_at, i.created_at, i.updated_at,
	COALESCE(d.content->'bride'->>'nickname',''), COALESCE(d.content->'groom'->>'nickname',''),
	COALESCE(i.published_version > 0 AND d.updated_at > i.published_at, false), i.slug_changes`

const fromJoins = ` FROM invitations i
	JOIN templates t ON t.id = i.template_id
	JOIN packages p ON p.code = i.package_code
	LEFT JOIN invitation_drafts d ON d.invitation_id = i.id`

func scanInv(row pgx.Row) (*Invitation, error) {
	var i Invitation
	err := row.Scan(&i.ID, &i.OwnerID, &i.Slug, &i.TemplateID, &i.TemplateSlug, &i.TemplateTier, &i.PackageCode, &i.Status, &i.IsPrivate, &i.PaidAt,
		&i.RevisionsUsed, &i.RevisionLimit, &i.PublishedVersion, &i.PublishedAt, &i.EventDate, &i.ExpiresAt, &i.CreatedAt, &i.UpdatedAt,
		&i.Bride, &i.Groom, &i.HasDraftChanges, &i.SlugChanges)
	if db.IsNoRows(err) {
		return nil, httpx.ErrNotFound
	}
	i.SlugChangesLeft = max(0, MaxSlugChanges-i.SlugChanges)
	return &i, err
}

// Get always scopes by owner: other users' invitations are indistinguishable from missing (404).
func (s *Service) Get(ctx context.Context, q db.Querier, owner, id uuid.UUID) (*Invitation, error) {
	return scanInv(q.QueryRow(ctx, `SELECT `+selectCols+fromJoins+` WHERE i.id=$1 AND i.owner_id=$2`, id, owner))
}

func (s *Service) getForUpdate(ctx context.Context, tx pgx.Tx, owner, id uuid.UUID) (*Invitation, error) {
	// lock the invitation row first (FOR UPDATE can't apply to the nullable side of an outer join)
	var locked uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT id FROM invitations WHERE id=$1 AND owner_id=$2 FOR UPDATE`, id, owner).Scan(&locked); err != nil {
		if db.IsNoRows(err) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	return s.Get(ctx, tx, owner, id)
}

func (s *Service) List(ctx context.Context, owner uuid.UUID) ([]*Invitation, error) {
	rows, err := s.db.Query(ctx, `SELECT `+selectCols+fromJoins+` WHERE i.owner_id=$1 ORDER BY i.created_at DESC`, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*Invitation{}
	for rows.Next() {
		i, err := scanInv(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, i)
	}
	return out, rows.Err()
}

var slugClean = regexp.MustCompile(`[^a-z0-9]+`)

func slugPart(s string) string {
	s = strings.Trim(slugClean.ReplaceAllString(strings.ToLower(s), "-"), "-")
	if len(s) > 20 {
		s = strings.Trim(s[:20], "-")
	}
	if s == "" {
		s = "undangan"
	}
	return s
}

func randSuffix() string {
	const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	for i := range b {
		b[i] = alphabet[int(b[i])%len(alphabet)]
	}
	return string(b)
}

func (s *Service) templateBySlug(ctx context.Context, q db.Querier, slug string) (int16, string, error) {
	var id int16
	var tier string
	var active bool
	err := q.QueryRow(ctx, `SELECT id, tier, is_active FROM templates WHERE slug=$1`, slug).Scan(&id, &tier, &active)
	if db.IsNoRows(err) || (err == nil && !active) {
		return 0, "", ErrTemplateUnavailable
	}
	return id, tier, err
}

func (s *Service) Create(ctx context.Context, owner uuid.UUID, bride, groom, tmpl string) (*Invitation, error) {
	bride, groom = strings.TrimSpace(bride), strings.TrimSpace(groom)
	c := DefaultContent(bride, groom)
	if fe := c.Validate(false); fe != nil {
		return nil, httpx.Validation(fe)
	}
	if bride == "" || groom == "" {
		return nil, httpx.Validation(map[string]string{"bride": "Isi nama kedua mempelai"})
	}
	var count int
	if err := s.db.QueryRow(ctx, `SELECT count(*) FROM invitations WHERE owner_id=$1`, owner).Scan(&count); err != nil {
		return nil, err
	}
	if count >= 20 {
		return nil, httpx.NewError(http.StatusConflict, "LIMIT", "Maksimal 20 undangan per akun")
	}
	tid, _, err := s.templateBySlug(ctx, s.db, tmpl)
	if err != nil {
		return nil, err
	}
	content, _ := json.Marshal(c)
	var id uuid.UUID
	for attempt := 0; attempt < 5; attempt++ {
		slug := slugPart(bride) + "-" + slugPart(groom) + "-" + randSuffix()
		err = s.db.WithTx(ctx, func(tx pgx.Tx) error {
			if err := tx.QueryRow(ctx, `INSERT INTO invitations (owner_id, slug, template_id, event_date) VALUES ($1,$2,$3,$4) RETURNING id`,
				owner, slug, tid, c.PrimaryDate()).Scan(&id); err != nil {
				return err
			}
			_, err := tx.Exec(ctx, `INSERT INTO invitation_drafts (invitation_id, content) VALUES ($1,$2)`, id, content)
			return err
		})
		if err == nil || !db.IsUniqueViolation(err) {
			break
		}
	}
	if err != nil {
		return nil, err
	}
	return s.Get(ctx, s.db, owner, id)
}

func (s *Service) GetDraft(ctx context.Context, owner, id uuid.UUID) (json.RawMessage, time.Time, error) {
	var c json.RawMessage
	var at time.Time
	err := s.db.QueryRow(ctx, `SELECT d.content, d.updated_at FROM invitation_drafts d JOIN invitations i ON i.id=d.invitation_id
		WHERE i.id=$1 AND i.owner_id=$2`, id, owner).Scan(&c, &at)
	if db.IsNoRows(err) {
		return nil, at, httpx.ErrNotFound
	}
	return c, at, err
}

// SaveDraft never touches the revision quota.
func (s *Service) SaveDraft(ctx context.Context, owner, id uuid.UUID, c *Content) (time.Time, error) {
	if fe := c.Validate(false); fe != nil {
		return time.Time{}, httpx.Validation(fe)
	}
	b, _ := json.Marshal(c)
	var at time.Time
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE invitations SET event_date = CASE WHEN status='draft' THEN $3 ELSE event_date END, updated_at=now()
			WHERE id=$1 AND owner_id=$2`, id, owner, c.PrimaryDate())
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return httpx.ErrNotFound
		}
		return tx.QueryRow(ctx, `UPDATE invitation_drafts SET content=$2, updated_at=now() WHERE invitation_id=$1 RETURNING updated_at`, id, b).Scan(&at)
	})
	return at, err
}

// SetTemplate: any active template may be chosen for the draft/preview (premium shows a watermark);
// publishing a premium template on Basic is blocked in Publish.
func (s *Service) SetTemplate(ctx context.Context, owner, id uuid.UUID, slug string) (*Invitation, error) {
	tid, _, err := s.templateBySlug(ctx, s.db, slug)
	if err != nil {
		return nil, err
	}
	tag, err := s.db.Exec(ctx, `UPDATE invitations SET template_id=$3, updated_at=now() WHERE id=$1 AND owner_id=$2`, id, owner, tid)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, httpx.ErrNotFound
	}
	// touching the draft marks "unpublished changes"
	_, _ = s.db.Exec(ctx, `UPDATE invitation_drafts SET updated_at=now() WHERE invitation_id=$1`, id)
	return s.Get(ctx, s.db, owner, id)
}

func (s *Service) SetPrivate(ctx context.Context, owner, id uuid.UUID, private bool) (*Invitation, error) {
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		inv, err := s.getForUpdate(ctx, tx, owner, id)
		if err != nil {
			return err
		}
		if private && inv.PackageCode != "premium" {
			return ErrFeatureRequiresPremium
		}
		_, err = tx.Exec(ctx, `UPDATE invitations SET is_private=$2, updated_at=now() WHERE id=$1`, id, private)
		return err
	})
	if err != nil {
		return nil, err
	}
	return s.Get(ctx, s.db, owner, id)
}

type PublishResult struct {
	Version    int  `json:"version"`
	IsRevision bool `json:"is_revision"`
}

// Publish is transactional: SELECT ... FOR UPDATE serialises concurrent publishes so the quota can't be overrun.
func (s *Service) Publish(ctx context.Context, owner, id uuid.UUID) (*PublishResult, error) {
	var res PublishResult
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		inv, err := s.getForUpdate(ctx, tx, owner, id)
		if err != nil {
			return err // 404 for other owners (anti-IDOR)
		}
		if !inv.IsPaid() {
			return ErrPaymentRequired
		}
		var tierNow string
		var active bool
		if err := tx.QueryRow(ctx, `SELECT tier, is_active FROM templates WHERE id=$1`, inv.TemplateID).Scan(&tierNow, &active); err != nil {
			return err
		}
		if !active {
			return ErrTemplateUnavailable
		}
		if tierNow == "premium" && inv.PackageCode != "premium" {
			return ErrTemplateRequiresPremium
		}
		if inv.PackageCode == "custom" && tierNow != "custom" {
			return ErrCustomPackageOnly
		}
		if inv.IsPrivate && inv.PackageCode != "premium" {
			return ErrFeatureRequiresPremium
		}
		isRevision := inv.PublishedVersion > 0
		if isRevision && inv.RevisionLimit != nil && inv.RevisionsUsed >= *inv.RevisionLimit {
			return ErrRevisionQuotaExceeded
		}
		var raw []byte
		if err := tx.QueryRow(ctx, `SELECT content FROM invitation_drafts WHERE invitation_id=$1`, id).Scan(&raw); err != nil {
			return err
		}
		c, err := DecodeContent(raw)
		if err != nil {
			return err
		}
		if fe := c.Validate(true); fe != nil { // server-side re-validation
			return httpx.Validation(fe)
		}
		if tierNow == "custom" {
			// the owner's own design: must be a finished (and, for HTML, approved) file of this invitation;
			// the display paths are rebuilt here from the media row
			if err := resolveCustom(ctx, tx, id, inv.TemplateSlug, c); err != nil {
				return err
			}
			if raw, err = json.Marshal(c); err != nil {
				return err
			}
		} else {
			c.Custom = nil
		}
		ver := inv.PublishedVersion + 1
		if _, err := tx.Exec(ctx, `INSERT INTO invitation_versions (invitation_id, version, template_id, content) VALUES ($1,$2,$3,$4)`,
			id, ver, inv.TemplateID, raw); err != nil {
			return err
		}
		ed := c.PrimaryDate()
		var exp *time.Time
		if ed != nil {
			e := ed.AddDate(0, 3, 0)
			exp = &e
		}
		inc := 0
		if isRevision {
			inc = 1
		}
		if _, err := tx.Exec(ctx, `UPDATE invitations SET published_version=$2, published_at=now(), revisions_used=revisions_used+$3,
			status='active', event_date=$4, expires_at=$5, updated_at=now() WHERE id=$1`, id, ver, inc, ed, exp); err != nil {
			return err
		}
		res = PublishResult{Version: ver, IsRevision: isRevision}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func (s *Service) Delete(ctx context.Context, owner, id uuid.UUID) error {
	tag, err := s.db.Exec(ctx, `DELETE FROM invitations WHERE id=$1 AND owner_id=$2`, id, owner)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	return nil
}

// ---------------- public ----------------

type Published struct {
	ID        uuid.UUID       `json:"-"`
	Slug      string          `json:"slug"`
	Template  string          `json:"template"`
	Content   json.RawMessage `json:"content"`
	IsPrivate bool            `json:"-"`
	Status    string          `json:"status"`
	ExpiresAt *time.Time      `json:"expires_at"`
}

var ErrNotPublished = errors.New("not published")

func (s *Service) GetPublished(ctx context.Context, slug string) (*Published, error) {
	var p Published
	err := s.db.QueryRow(ctx, `SELECT i.id, i.slug, t.slug, v.content, i.is_private, i.status, i.expires_at
		FROM invitations i
		JOIN invitation_versions v ON v.invitation_id=i.id AND v.version=i.published_version
		JOIN templates t ON t.id=v.template_id
		WHERE i.id = COALESCE((SELECT id FROM invitations WHERE slug=$1), (SELECT invitation_id FROM invitation_slug_aliases WHERE slug=$1))
		AND i.published_version > 0 AND i.status <> 'draft'`, slug).
		Scan(&p.ID, &p.Slug, &p.Template, &p.Content, &p.IsPrivate, &p.Status, &p.ExpiresAt)
	if db.IsNoRows(err) {
		return nil, httpx.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if p.Status == "active" && p.ExpiresAt != nil && time.Now().After(*p.ExpiresAt) {
		p.Status = "expired"
	}
	return &p, nil
}

// ---------------- external orders (e.g. Shopee forms) ----------------

// CreatePaidDraftTx creates a draft invitation that is already paid for (the buyer paid outside
// the website), plus its draft content and a paid order row so it shows in revenue and refunds.
func CreatePaidDraftTx(ctx context.Context, tx pgx.Tx, owner uuid.UUID, templateID int16, pkg string, c *Content, gateway, gatewayRef string) (uuid.UUID, string, error) {
	if fe := c.Validate(false); fe != nil {
		return uuid.Nil, "", httpx.Validation(fe)
	}
	content, _ := json.Marshal(c)
	var id uuid.UUID
	var slug string
	for attempt := 0; ; attempt++ {
		if attempt == 8 {
			return uuid.Nil, "", errors.New("could not allocate a unique slug")
		}
		slug = slugPart(c.Bride.Nickname) + "-" + slugPart(c.Groom.Nickname) + "-" + randSuffix()
		err := tx.QueryRow(ctx, `INSERT INTO invitations (owner_id, slug, template_id, package_code, paid_at, event_date)
			VALUES ($1,$2,$3,$4,now(),$5) ON CONFLICT (slug) DO NOTHING RETURNING id`,
			owner, slug, templateID, pkg, c.PrimaryDate()).Scan(&id)
		if err == nil {
			break
		}
		if !db.IsNoRows(err) {
			return uuid.Nil, "", err
		}
	}
	if _, err := tx.Exec(ctx, `INSERT INTO invitation_drafts (invitation_id, content) VALUES ($1,$2)`, id, content); err != nil {
		return uuid.Nil, "", err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO orders (invitation_id, type, package_code, amount_idr, status, gateway, gateway_ref, paid_at)
		SELECT $1, 'new', code, price_idr, 'paid', $3, $4, now() FROM packages WHERE code=$2`, id, pkg, gateway, gatewayRef); err != nil {
		return uuid.Nil, "", err
	}
	return id, slug, nil
}

// CustomKind is the media kind a "Desain Sendiri" template shows.
func CustomKind(templateSlug string) string {
	if templateSlug == "desain-html" {
		return "site"
	}
	return "video"
}

func resolveCustom(ctx context.Context, tx pgx.Tx, inv uuid.UUID, templateSlug string, c *Content) error {
	if c.Custom == nil {
		return ErrCustomMissing
	}
	mid, err := uuid.Parse(c.Custom.MediaID)
	if err != nil {
		return ErrCustomMissing
	}
	var status string
	var review, pub, thumb *string
	err = tx.QueryRow(ctx, `SELECT status, review, public_path, thumb_path FROM media WHERE id=$1 AND invitation_id=$2 AND kind=$3`,
		mid, inv, CustomKind(templateSlug)).Scan(&status, &review, &pub, &thumb)
	if db.IsNoRows(err) {
		return ErrCustomMissing
	}
	if err != nil {
		return err
	}
	switch {
	case status == "rejected":
		return ErrCustomMissing
	case status != "ready":
		return ErrCustomProcessing
	}
	if templateSlug == "desain-html" {
		switch {
		case review == nil || *review == "pending":
			return ErrCustomReview
		case *review != "approved":
			return ErrCustomRejected
		}
		c.Custom.Src, c.Custom.Poster = "/media/site/"+mid.String()+"/pub/index.html", ""
		return nil
	}
	if pub == nil {
		return ErrCustomProcessing
	}
	c.Custom.Src, c.Custom.Poster = *pub, ""
	if thumb != nil {
		c.Custom.Poster = *thumb
	}
	return nil
}

// ---------------- changing the link ----------------

// MaxSlugChanges is how often a published invitation's link may change (before the first publish it is free).
const MaxSlugChanges = 3

var (
	slugRe        = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	ErrSlugTaken  = httpx.NewError(http.StatusConflict, "SLUG_TAKEN", "Tautan ini sudah dipakai undangan lain. Coba variasi lain, mis. tambahkan tanggal.")
	ErrSlugSame   = httpx.NewError(http.StatusUnprocessableEntity, "SLUG_SAME", "Ini sudah tautan undangan Anda")
	ErrSlugQuota  = httpx.NewError(http.StatusForbidden, "SLUG_CHANGES_EXCEEDED", fmt.Sprintf("Tautan sudah diubah %d kali, batas maksimal untuk undangan yang sudah terbit.", MaxSlugChanges))
	reservedSlugs = map[string]bool{"admin": true, "api": true, "media": true, "undangan": true, "ikatan": true, "ikatanlive": true, "test": true, "demo": true, "contoh": true}
)

// NormalizeSlug turns what the owner typed into a slug, or returns a field error.
func NormalizeSlug(in string) (string, string) {
	s := strings.Trim(slugClean.ReplaceAllString(strings.ToLower(strings.TrimSpace(in)), "-"), "-")
	switch {
	case len(s) < 3:
		return "", "Minimal 3 karakter (huruf kecil, angka, dan tanda -)"
	case len(s) > 40:
		return "", "Maksimal 40 karakter"
	case !slugRe.MatchString(s):
		return "", "Hanya huruf kecil, angka, dan tanda -"
	case reservedSlugs[s]:
		return "", "Tautan ini tidak bisa dipakai"
	}
	return s, ""
}

// slugFree reports whether slug is unused by any other invitation, current link or old one.
func slugFree(ctx context.Context, q db.Querier, id uuid.UUID, slug string) (bool, error) {
	var taken bool
	err := q.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM invitations WHERE slug=$1 AND id<>$2)
		OR EXISTS (SELECT 1 FROM invitation_slug_aliases WHERE slug=$1 AND invitation_id<>$2)`, slug, id).Scan(&taken)
	return !taken, err
}

// SlugAvailable is the live check in the settings form.
func (s *Service) SlugAvailable(ctx context.Context, owner, id uuid.UUID, slug string) (bool, error) {
	if _, err := s.Get(ctx, s.db, owner, id); err != nil {
		return false, err
	}
	return slugFree(ctx, s.db, id, slug)
}

// ChangeSlug moves the invitation to a new link. Once published, the old link stays as an alias that redirects
// here, so links already sent to guests (also personal ?g= links) keep working.
func (s *Service) ChangeSlug(ctx context.Context, owner, id uuid.UUID, slug string) (*Invitation, string, error) {
	var old string
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		inv, err := s.getForUpdate(ctx, tx, owner, id)
		if err != nil {
			return err
		}
		old = inv.Slug
		if slug == old {
			return ErrSlugSame
		}
		published := inv.PublishedVersion > 0
		if published && inv.SlugChanges >= MaxSlugChanges {
			return ErrSlugQuota
		}
		// serialise everyone touching either slug (taking the locks in a fixed order)
		a, b := old, slug
		if b < a {
			a, b = b, a
		}
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('slug:'||$1)), pg_advisory_xact_lock(hashtext('slug:'||$2))`, a, b); err != nil {
			return err
		}
		if ok, err := slugFree(ctx, tx, id, slug); err != nil {
			return err
		} else if !ok {
			return ErrSlugTaken
		}
		// taking back one of our own old links: it is the current one again
		if _, err := tx.Exec(ctx, `DELETE FROM invitation_slug_aliases WHERE slug=$1 AND invitation_id=$2`, slug, id); err != nil {
			return err
		}
		inc := 0
		if published {
			inc = 1
			if _, err := tx.Exec(ctx, `INSERT INTO invitation_slug_aliases (slug, invitation_id) VALUES ($1,$2)`, old, id); err != nil {
				return err
			}
		}
		_, err = tx.Exec(ctx, `UPDATE invitations SET slug=$2, slug_changes=slug_changes+$3, updated_at=now() WHERE id=$1`, id, slug, inc)
		if db.IsUniqueViolation(err) {
			return ErrSlugTaken
		}
		return err
	})
	if err != nil {
		return nil, "", err
	}
	inv, err := s.Get(ctx, s.db, owner, id)
	return inv, old, err
}
