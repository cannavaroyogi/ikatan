// Package guest manages guest lists and personal invitation links.
//
// Link token = first 128 bits of HMAC-SHA256(GUEST_TOKEN_SECRET, guest_id), base64url.
// Only SHA-256(token) is stored, so a DB leak doesn't reveal working links, yet the owner
// can always re-display a guest's link (it is re-derived from the server secret).
package guest

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/csv"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

type Tokens struct{ secret []byte }

func NewTokens(secret []byte) *Tokens { return &Tokens{secret: secret} }

func (t *Tokens) Token(guestID uuid.UUID) string {
	m := hmac.New(sha256.New, t.secret)
	m.Write(guestID[:])
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil)[:16])
}

func Hash(token string) []byte {
	h := sha256.Sum256([]byte(token))
	return h[:]
}

type Guest struct {
	ID        uuid.UUID  `json:"id"`
	Name      string     `json:"name"`
	Phone     *string    `json:"phone"`
	Link      string     `json:"link"`
	SentAt    *time.Time `json:"sent_at"`
	CreatedAt time.Time  `json:"created_at"`
	Attending *bool      `json:"attending"`
	Pax       *int       `json:"pax"`
}

type Resolved struct {
	ID   uuid.UUID
	Name string
}

// Resolve maps a link token to a guest of the given invitation (nil if absent/invalid).
func Resolve(ctx context.Context, q db.Querier, invID uuid.UUID, token string) (*Resolved, error) {
	if token == "" || len(token) > 64 {
		return nil, nil
	}
	var g Resolved
	err := q.QueryRow(ctx, `SELECT id, name FROM guests WHERE token_hash=$1 AND invitation_id=$2`, Hash(token), invID).Scan(&g.ID, &g.Name)
	if db.IsNoRows(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &g, nil
}

type Handler struct {
	cfg    *config.Config
	db     *db.DB
	tokens *Tokens
}

func NewHandler(cfg *config.Config, d *db.DB, t *Tokens) *Handler {
	return &Handler{cfg: cfg, db: d, tokens: t}
}

func (h *Handler) Routes(r chi.Router) {
	r.Get("/", httpx.Handler(h.list))
	r.Post("/", httpx.Handler(h.create))
	r.Post("/import", httpx.Handler(h.importCSV))
	r.Delete("/{gid}", httpx.Handler(h.delete))
	r.Post("/{gid}/sent", httpx.Handler(h.markSent))
}

// ownedSlug verifies ownership and returns the invitation slug.
func (h *Handler) ownedSlug(r *http.Request) (uuid.UUID, string, error) {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return id, "", err
	}
	var slug string
	err = h.db.QueryRow(r.Context(), `SELECT slug FROM invitations WHERE id=$1 AND owner_id=$2`, id, auth.UserFrom(r.Context()).ID).Scan(&slug)
	if db.IsNoRows(err) {
		return id, "", httpx.ErrNotFound
	}
	return id, slug, err
}

func (h *Handler) link(slug string, gid uuid.UUID) string {
	return h.cfg.BaseURL + "/i/" + slug + "?g=" + h.tokens.Token(gid)
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	id, slug, err := h.ownedSlug(r)
	if err != nil {
		return err
	}
	rows, err := h.db.Query(r.Context(), `SELECT g.id, g.name, g.phone, g.sent_at, g.created_at, rv.attending, rv.pax
		FROM guests g LEFT JOIN rsvps rv ON rv.guest_id=g.id
		WHERE g.invitation_id=$1 ORDER BY g.created_at`, id)
	if err != nil {
		return err
	}
	defer rows.Close()
	out := []Guest{}
	for rows.Next() {
		var g Guest
		if err := rows.Scan(&g.ID, &g.Name, &g.Phone, &g.SentAt, &g.CreatedAt, &g.Attending, &g.Pax); err != nil {
			return err
		}
		g.Link = h.link(slug, g.ID)
		out = append(out, g)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"guests": out, "public_link": h.cfg.BaseURL + "/i/" + slug})
	return nil
}

var phoneRe = regexp.MustCompile(`^\+?[0-9][0-9 \-]{6,18}$`)

// NormalizePhone converts Indonesian numbers to 62xxxxxxxx (wa.me format).
func NormalizePhone(p string) (string, bool) {
	p = strings.TrimSpace(p)
	if p == "" {
		return "", true
	}
	if !phoneRe.MatchString(p) {
		return "", false
	}
	p = strings.NewReplacer(" ", "", "-", "", "+", "").Replace(p)
	if strings.HasPrefix(p, "0") {
		p = "62" + p[1:]
	}
	if len(p) < 9 || len(p) > 15 {
		return "", false
	}
	return p, true
}

type input struct {
	Name  string `json:"name"`
	Phone string `json:"phone"`
}

func clean(in input) (string, *string, string) {
	name := strings.Join(strings.Fields(in.Name), " ")
	if name == "" {
		return "", nil, "Nama wajib diisi"
	}
	if utf8.RuneCountInString(name) > 60 {
		return "", nil, "Nama maksimal 60 karakter"
	}
	ph, ok := NormalizePhone(in.Phone)
	if !ok {
		return "", nil, "Nomor HP tidak valid"
	}
	if ph == "" {
		return name, nil, ""
	}
	return name, &ph, ""
}

const maxGuests = 1000

func (h *Handler) insert(ctx context.Context, tx pgx.Tx, invID uuid.UUID, name string, phone *string) (uuid.UUID, error) {
	gid := uuid.New()
	_, err := tx.Exec(ctx, `INSERT INTO guests (id, invitation_id, name, phone, token_hash) VALUES ($1,$2,$3,$4,$5)`,
		gid, invID, name, phone, Hash(h.tokens.Token(gid)))
	return gid, err
}

func (h *Handler) countGuests(ctx context.Context, tx pgx.Tx, invID uuid.UUID) (int, error) {
	// lock invitation row to serialise concurrent inserts against the cap
	if _, err := tx.Exec(ctx, `SELECT 1 FROM invitations WHERE id=$1 FOR UPDATE`, invID); err != nil {
		return 0, err
	}
	var n int
	err := tx.QueryRow(ctx, `SELECT count(*) FROM guests WHERE invitation_id=$1`, invID).Scan(&n)
	return n, err
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	id, slug, err := h.ownedSlug(r)
	if err != nil {
		return err
	}
	var in input
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	name, phone, msg := clean(in)
	if msg != "" {
		return httpx.Validation(map[string]string{"name": msg})
	}
	var gid uuid.UUID
	err = h.db.WithTx(r.Context(), func(tx pgx.Tx) error {
		n, err := h.countGuests(r.Context(), tx, id)
		if err != nil {
			return err
		}
		if n >= maxGuests {
			return httpx.NewError(http.StatusConflict, "GUEST_LIMIT", "Maksimal 1.000 tamu per undangan")
		}
		gid, err = h.insert(r.Context(), tx, id, name, phone)
		return err
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"guest": Guest{ID: gid, Name: name, Phone: phone, Link: h.link(slug, gid), CreatedAt: time.Now()}})
	return nil
}

// importCSV accepts {"csv": "nama,nomor\n..."}; header row optional.
func (h *Handler) importCSV(w http.ResponseWriter, r *http.Request) error {
	id, _, err := h.ownedSlug(r)
	if err != nil {
		return err
	}
	var in struct {
		CSV string `json:"csv"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	cr := csv.NewReader(strings.NewReader(in.CSV))
	cr.FieldsPerRecord = -1
	cr.TrimLeadingSpace = true
	type row struct {
		name  string
		phone *string
	}
	var rows []row
	var errs []string
	line := 0
	for {
		rec, err := cr.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		line++
		if err != nil {
			return httpx.Validation(map[string]string{"csv": "Format CSV tidak valid"})
		}
		if len(rec) == 0 || (len(rec) == 1 && strings.TrimSpace(rec[0]) == "") {
			continue
		}
		first := strings.ToLower(strings.TrimSpace(rec[0]))
		if line == 1 && (first == "nama" || first == "name") {
			continue
		}
		in := input{Name: rec[0]}
		if len(rec) > 1 {
			in.Phone = rec[1]
		}
		name, phone, msg := clean(in)
		if msg != "" {
			errs = append(errs, "Baris "+itoa(line)+": "+msg)
			continue
		}
		rows = append(rows, row{name, phone})
		if len(rows) > maxGuests {
			return httpx.Validation(map[string]string{"csv": "Maksimal 1.000 baris"})
		}
	}
	added := 0
	err = h.db.WithTx(r.Context(), func(tx pgx.Tx) error {
		n, err := h.countGuests(r.Context(), tx, id)
		if err != nil {
			return err
		}
		if n+len(rows) > maxGuests {
			return httpx.NewError(http.StatusConflict, "GUEST_LIMIT", "Total tamu melebihi 1.000")
		}
		for _, rw := range rows {
			if _, err := h.insert(r.Context(), tx, id, rw.name, rw.phone); err != nil {
				return err
			}
			added++
		}
		return nil
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"added": added, "errors": errs})
	return nil
}

func itoa(i int) string {
	if i == 0 {
		return "0"
	}
	var b []byte
	for i > 0 {
		b = append([]byte{byte('0' + i%10)}, b...)
		i /= 10
	}
	return string(b)
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) error {
	id, _, err := h.ownedSlug(r)
	if err != nil {
		return err
	}
	gid, err := invitation.ParseID(r, "gid")
	if err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), `DELETE FROM guests WHERE id=$1 AND invitation_id=$2`, gid, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

func (h *Handler) markSent(w http.ResponseWriter, r *http.Request) error {
	id, _, err := h.ownedSlug(r)
	if err != nil {
		return err
	}
	gid, err := invitation.ParseID(r, "gid")
	if err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), `UPDATE guests SET sent_at=now() WHERE id=$1 AND invitation_id=$2`, gid, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}
