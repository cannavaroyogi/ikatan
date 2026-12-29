// Package orderform: order forms for buyers who pay outside the website (Shopee).
//
// Flow: an admin generates a form for a theme + package and sends the buyer its link
// (/formulir/{token}). After the Shopee payment the admin sends the activation code; the
// buyer fills in the wedding details and submits with that code. Submitting creates the
// buyer's account (by email) and a paid draft invitation that admins may then edit for them.
package orderform

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/ratelimit"
)

// MaxFailedCodes locks a form after this many wrong activation codes (an admin can issue a new code).
const MaxFailedCodes = 10

var (
	errClosed    = httpx.NewError(http.StatusGone, "FORM_CLOSED", "Formulir ini sudah tidak bisa dipakai. Hubungi admin lewat chat Shopee.")
	errSubmitted = httpx.NewError(http.StatusConflict, "FORM_SUBMITTED", "Formulir ini sudah dikirim. Hubungi admin lewat chat Shopee bila ada perubahan.")
	errLocked    = httpx.NewError(http.StatusLocked, "FORM_LOCKED", "Terlalu banyak kode aktivasi yang salah. Minta kode baru ke admin lewat chat Shopee.")
	timeRe       = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)
	waRe         = regexp.MustCompile(`^\+?[0-9][0-9 \-]{7,18}$`)
)

type Handler struct {
	db *db.DB
	rl *ratelimit.Limiter
}

func NewHandler(d *db.DB, rl *ratelimit.Limiter) *Handler { return &Handler{db: d, rl: rl} }

// ---------------- codes ----------------

const codeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789" // no 0/O, 1/I/L

func randString(alphabet string, n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	for i := range b {
		b[i] = alphabet[int(b[i])%len(alphabet)]
	}
	return string(b)
}

func newToken() string { return randString("abcdefghijkmnpqrstuvwxyz23456789", 16) }

// newCode returns an activation code like "K7QP-3MXD" (31^8 ≈ 8.5e11 combinations).
func newCode() string { c := randString(codeAlphabet, 8); return c[:4] + "-" + c[4:] }

// normCode ignores case, spaces and dashes so codes are forgiving to type.
func normCode(s string) string {
	return strings.NewReplacer("-", "", " ", "").Replace(strings.ToUpper(s))
}

func codeMatches(given, stored string) bool {
	a, b := normCode(given), strings.ReplaceAll(stored, "-", "")
	return len(a) == len(b) && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// ---------------- submission ----------------

type PersonIn struct {
	FullName string `json:"full_name"`
	Nickname string `json:"nickname"`
	Father   string `json:"father"`
	Mother   string `json:"mother"`
}

type EventIn struct {
	Date     string `json:"date"`
	Start    string `json:"start"`
	End      string `json:"end"`
	Timezone string `json:"timezone"`
	Venue    string `json:"venue"`
	Address  string `json:"address"`
	MapsURL  string `json:"maps_url"`
}

// Submission is what the buyer fills in. It is stored as-is (minus the code) for admins.
type Submission struct {
	Email      string   `json:"email"`
	WhatsApp   string   `json:"whatsapp"`
	Groom      PersonIn `json:"groom"`
	Bride      PersonIn `json:"bride"`
	Wali       string   `json:"wali"`
	Akad       EventIn  `json:"akad"`
	Resepsi    EventIn  `json:"resepsi"`
	PhotosURL  string   `json:"photos_url"`
	BrideStyle string   `json:"bride_style"`
	Notes      string   `json:"notes"`
}

func clean(s string) string { return strings.Join(strings.Fields(s), " ") }

func (s *Submission) normalize() {
	s.Email = strings.ToLower(strings.TrimSpace(s.Email))
	s.WhatsApp = strings.TrimSpace(s.WhatsApp)
	for _, p := range []*PersonIn{&s.Groom, &s.Bride} {
		p.FullName, p.Nickname, p.Father, p.Mother = clean(p.FullName), clean(p.Nickname), clean(p.Father), clean(p.Mother)
	}
	s.Wali = clean(s.Wali)
	for _, e := range []*EventIn{&s.Akad, &s.Resepsi} {
		e.Venue, e.Address, e.MapsURL = clean(e.Venue), strings.TrimSpace(e.Address), strings.TrimSpace(e.MapsURL)
		e.Date, e.Start, e.End = strings.TrimSpace(e.Date), strings.TrimSpace(e.Start), strings.TrimSpace(e.End)
		if e.Timezone == "" {
			e.Timezone = "WIB"
		}
	}
	s.PhotosURL = strings.TrimSpace(s.PhotosURL)
	s.Notes = strings.TrimSpace(s.Notes)
}

type errs map[string]string

func (f errs) max(k, v string, n int) {
	if utf8.RuneCountInString(v) > n {
		f[k] = "Terlalu panjang (maks. " + strconv.Itoa(n) + " karakter)"
	}
}

func (f errs) req(k, v string) {
	if v == "" {
		f[k] = "Wajib diisi"
	}
}

func validHTTPS(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != "" && u.User == nil
}

func (s *Submission) validate() map[string]string {
	f := errs{}
	if _, ok := auth.NormalizeEmail(s.Email); !ok {
		f["email"] = "Email tidak valid"
	}
	if !waRe.MatchString(s.WhatsApp) {
		f["whatsapp"] = "Nomor WhatsApp tidak valid"
	}
	for _, p := range []struct {
		k string
		v *PersonIn
	}{{"groom", &s.Groom}, {"bride", &s.Bride}} {
		f.req(p.k+".full_name", p.v.FullName)
		f.req(p.k+".nickname", p.v.Nickname)
		f.max(p.k+".full_name", p.v.FullName, 60)
		f.max(p.k+".nickname", p.v.Nickname, 60)
		f.max(p.k+".father", p.v.Father, 50)
		f.max(p.k+".mother", p.v.Mother, 50)
	}
	f.max("wali", s.Wali, 60)
	for _, e := range []struct {
		k        string
		v        *EventIn
		required bool
	}{{"akad", &s.Akad, true}, {"resepsi", &s.Resepsi, false}} {
		filled := e.v.Date != "" || e.v.Venue != "" || e.v.Start != ""
		if e.required || filled {
			f.req(e.k+".date", e.v.Date)
			f.req(e.k+".start", e.v.Start)
			f.req(e.k+".venue", e.v.Venue)
		}
		if e.v.Date != "" {
			if _, err := time.Parse("2006-01-02", e.v.Date); err != nil {
				f[e.k+".date"] = "Format tanggal tidak valid"
			}
		}
		if e.v.Start != "" && !timeRe.MatchString(e.v.Start) {
			f[e.k+".start"] = "Format jam HH:MM"
		}
		if e.v.End != "" && !timeRe.MatchString(e.v.End) {
			f[e.k+".end"] = "Format jam HH:MM"
		}
		switch e.v.Timezone {
		case "WIB", "WITA", "WIT":
		default:
			f[e.k+".timezone"] = "Pilih WIB, WITA, atau WIT"
		}
		f.max(e.k+".venue", e.v.Venue, 120)
		f.max(e.k+".address", e.v.Address, 200)
		if e.v.MapsURL != "" && (len(e.v.MapsURL) > 500 || !invitation.ValidMapsURL(e.v.MapsURL)) {
			f[e.k+".maps_url"] = "Tempel tautan dari Google Maps → Bagikan (maps.app.goo.gl/…)"
		}
	}
	if s.PhotosURL != "" && (len(s.PhotosURL) > 500 || !validHTTPS(s.PhotosURL)) {
		f["photos_url"] = "Tempel tautan lengkap (mis. https://drive.google.com/…)"
	}
	switch s.BrideStyle {
	case "", "veil", "hijab":
	default:
		f["bride_style"] = "Pilihan tidak valid"
	}
	f.max("notes", s.Notes, 1000)
	if len(f) == 0 {
		return nil
	}
	return f
}

func parentsLine(child string, p PersonIn) string {
	switch {
	case p.Father != "" && p.Mother != "":
		return child + " dari " + p.Father + " & " + p.Mother
	case p.Father != "":
		return child + " dari " + p.Father
	case p.Mother != "":
		return child + " dari " + p.Mother
	}
	return ""
}

// content turns a submission into the invitation draft.
func (s *Submission) content() *invitation.Content {
	c := invitation.DefaultContent(s.Bride.Nickname, s.Groom.Nickname)
	c.Bride.FullName, c.Bride.Parents = s.Bride.FullName, parentsLine("Putri", s.Bride)
	c.Groom.FullName, c.Groom.Parents = s.Groom.FullName, parentsLine("Putra", s.Groom)
	ev := func(title string, e EventIn) invitation.Event {
		return invitation.Event{Title: title, Date: e.Date, Start: e.Start, End: e.End, Timezone: e.Timezone,
			Venue: e.Venue, Address: e.Address, MapsURL: e.MapsURL}
	}
	c.Events = []invitation.Event{ev("Akad nikah", s.Akad)}
	if s.Resepsi.Date != "" {
		c.Events = append(c.Events, ev("Resepsi", s.Resepsi))
	}
	c.BrideStyle = s.BrideStyle
	return &c
}

// ---------------- public ----------------

func (h *Handler) PublicRoutes(r chi.Router) {
	r.Get("/{token}", httpx.Handler(h.publicGet))
	r.Post("/{token}/submit", httpx.Handler(h.submit))
}

type publicForm struct {
	Template struct {
		Slug       string `json:"slug"`
		Name       string `json:"name"`
		Tier       string `json:"tier"`
		Collection string `json:"collection"`
	} `json:"template"`
	Package struct {
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"package"`
	Status string `json:"status"`
	Locked bool   `json:"locked"`
}

func (h *Handler) publicGet(w http.ResponseWriter, r *http.Request) error {
	var f publicForm
	var failed int
	err := h.db.QueryRow(r.Context(), `SELECT t.slug, t.name, t.tier, t.collection, p.code, p.name, f.status, f.failed_attempts
		FROM order_forms f JOIN templates t ON t.id=f.template_id JOIN packages p ON p.code=f.package_code
		WHERE f.token=$1`, chi.URLParam(r, "token")).
		Scan(&f.Template.Slug, &f.Template.Name, &f.Template.Tier, &f.Template.Collection, &f.Package.Code, &f.Package.Name, &f.Status, &failed)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	f.Locked = failed >= MaxFailedCodes
	httpx.JSON(w, http.StatusOK, map[string]any{"form": f})
	return nil
}

func (h *Handler) submit(w http.ResponseWriter, r *http.Request) error {
	token := chi.URLParam(r, "token")
	if ok, err := h.rl.Allow(r.Context(), "form:"+httpx.ClientIP(r), ratelimit.PublicWrite); err != nil {
		slog.Error("ratelimit", "err", err)
	} else if !ok {
		return httpx.ErrRateLimited
	}
	var in struct {
		Submission
		Code  string `json:"code"`
		Agree bool   `json:"agree"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	var formID uuid.UUID
	var code, status, pkg string
	var tid int16
	var failed int
	err := h.db.QueryRow(r.Context(), `SELECT id, activation_code, status, failed_attempts, template_id, package_code FROM order_forms WHERE token=$1`, token).
		Scan(&formID, &code, &status, &failed, &tid, &pkg)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	switch {
	case status == "submitted":
		return errSubmitted
	case status != "open":
		return errClosed
	case failed >= MaxFailedCodes:
		return errLocked
	}
	sub := in.Submission
	sub.normalize()
	fe := sub.validate()
	if fe == nil {
		fe = map[string]string{}
	}
	if !in.Agree {
		fe["agree"] = "Centang persetujuan untuk melanjutkan"
	}
	if strings.TrimSpace(in.Code) == "" {
		fe["code"] = "Masukkan kode aktivasi dari admin"
	}
	if len(fe) > 0 {
		return httpx.Validation(fe)
	}
	if !codeMatches(in.Code, code) {
		// Counted outside any transaction so a wrong code always sticks.
		_, _ = h.db.Exec(r.Context(), `UPDATE order_forms SET failed_attempts=failed_attempts+1 WHERE id=$1`, formID)
		if failed+1 >= MaxFailedCodes {
			return errLocked
		}
		return httpx.Validation(map[string]string{"code": "Kode aktivasi salah. Periksa lagi kode dari admin."})
	}

	stored, _ := json.Marshal(sub)
	var invID, owner uuid.UUID
	var slug string
	err = h.db.WithTx(r.Context(), func(tx pgx.Tx) error {
		var st string
		if err := tx.QueryRow(r.Context(), `SELECT status FROM order_forms WHERE id=$1 FOR UPDATE`, formID).Scan(&st); err != nil {
			return err
		}
		if st != "open" {
			return errSubmitted // lost a race with a concurrent submit
		}
		if err := tx.QueryRow(r.Context(), `INSERT INTO users (email, auth_provider, accepted_terms_at) VALUES ($1, 'email', now())
			ON CONFLICT (email) DO UPDATE SET accepted_terms_at = COALESCE(users.accepted_terms_at, now()) RETURNING id`, sub.Email).Scan(&owner); err != nil {
			return err
		}
		var err error
		invID, slug, err = invitation.CreatePaidDraftTx(r.Context(), tx, owner, tid, pkg, sub.content(), "shopee", "form:"+formID.String())
		if err != nil {
			return err
		}
		_, err = tx.Exec(r.Context(), `UPDATE order_forms SET status='submitted', submitted_at=now(), submission=$2, customer_email=$3, invitation_id=$4 WHERE id=$1`,
			formID, stored, sub.Email, invID)
		return err
	})
	if err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &owner, audit.FormSubmit, "form:"+formID.String(), map[string]any{"invitation": invID, "slug": slug})
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true, "email": sub.Email})
	return nil
}

// ---------------- admin ----------------

func (h *Handler) AdminRoutes(r chi.Router) {
	r.Get("/", httpx.Handler(h.list))
	r.Post("/", httpx.Handler(h.create))
	r.Get("/{id}", httpx.Handler(h.detail))
	r.Post("/{id}/cancel", httpx.Handler(h.cancel))
	r.Post("/{id}/new-code", httpx.Handler(h.newCode))
}

type AdminForm struct {
	ID             uuid.UUID        `json:"id"`
	Token          string           `json:"token"`
	ActivationCode string           `json:"activation_code"`
	Template       string           `json:"template"`
	TemplateName   string           `json:"template_name"`
	Package        string           `json:"package"`
	Channel        string           `json:"channel"`
	ChannelRef     string           `json:"channel_ref"`
	Note           string           `json:"note"`
	Status         string           `json:"status"`
	FailedAttempts int              `json:"failed_attempts"`
	Locked         bool             `json:"locked"`
	CreatedBy      *string          `json:"created_by"`
	CreatedAt      time.Time        `json:"created_at"`
	SubmittedAt    *time.Time       `json:"submitted_at"`
	CustomerEmail  *string          `json:"customer_email"`
	InvitationID   *uuid.UUID       `json:"invitation_id"`
	InvitationSlug *string          `json:"invitation_slug"`
	InvitationStat *string          `json:"invitation_status"`
	Couple         string           `json:"couple"`
	Submission     *json.RawMessage `json:"submission,omitempty"`
}

const adminCols = `f.id, f.token, f.activation_code, t.slug, t.name, f.package_code, f.channel, f.channel_ref, f.note, f.status,
	f.failed_attempts, u.email, f.created_at, f.submitted_at, f.customer_email, f.invitation_id, i.slug, i.status,
	COALESCE(NULLIF(concat_ws(' & ', NULLIF(f.submission->'bride'->>'nickname',''), NULLIF(f.submission->'groom'->>'nickname','')), ''), '')`

const adminFrom = ` FROM order_forms f JOIN templates t ON t.id=f.template_id
	LEFT JOIN users u ON u.id=f.created_by LEFT JOIN invitations i ON i.id=f.invitation_id`

func scanAdmin(row pgx.Row, withSub bool) (*AdminForm, error) {
	var a AdminForm
	dst := []any{&a.ID, &a.Token, &a.ActivationCode, &a.Template, &a.TemplateName, &a.Package, &a.Channel, &a.ChannelRef, &a.Note, &a.Status,
		&a.FailedAttempts, &a.CreatedBy, &a.CreatedAt, &a.SubmittedAt, &a.CustomerEmail, &a.InvitationID, &a.InvitationSlug, &a.InvitationStat, &a.Couple}
	if withSub {
		dst = append(dst, &a.Submission)
	}
	if err := row.Scan(dst...); err != nil {
		if db.IsNoRows(err) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	a.Locked = a.FailedAttempts >= MaxFailedCodes
	return &a, nil
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT `+adminCols+adminFrom+` ORDER BY f.created_at DESC LIMIT 300`)
	if err != nil {
		return err
	}
	defer rows.Close()
	out := []*AdminForm{}
	for rows.Next() {
		a, err := scanAdmin(rows, false)
		if err != nil {
			return err
		}
		out = append(out, a)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"forms": out})
	return nil
}

func (h *Handler) get(ctx context.Context, id uuid.UUID) (*AdminForm, error) {
	return scanAdmin(h.db.QueryRow(ctx, `SELECT `+adminCols+`, f.submission`+adminFrom+` WHERE f.id=$1`, id), true)
}

func (h *Handler) detail(w http.ResponseWriter, r *http.Request) error {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	a, err := h.get(r.Context(), id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"form": a})
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Template   string `json:"template"`
		Package    string `json:"package"`
		ChannelRef string `json:"channel_ref"`
		Note       string `json:"note"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	in.ChannelRef, in.Note = clean(in.ChannelRef), strings.TrimSpace(in.Note)
	fe := errs{}
	fe.max("channel_ref", in.ChannelRef, 80)
	fe.max("note", in.Note, 500)
	var tid int16
	var tier string
	var active bool
	err := h.db.QueryRow(r.Context(), `SELECT id, tier, is_active FROM templates WHERE slug=$1`, in.Template).Scan(&tid, &tier, &active)
	if db.IsNoRows(err) || (err == nil && !active) {
		fe["template"] = "Pilih tema yang aktif"
	} else if err != nil {
		return err
	}
	switch in.Package {
	case "basic", "premium":
		if tier == "premium" && in.Package != "premium" {
			fe["package"] = "Tema ini khusus Premium"
		}
	default:
		fe["package"] = "Pilih Basic atau Premium"
	}
	if len(fe) > 0 {
		return httpx.Validation(fe)
	}
	u := auth.UserFrom(r.Context())
	var id uuid.UUID
	for attempt := 0; attempt < 5; attempt++ {
		err = h.db.QueryRow(r.Context(), `INSERT INTO order_forms (token, activation_code, template_id, package_code, channel_ref, note, created_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, newToken(), newCode(), tid, in.Package, in.ChannelRef, in.Note, u.ID).Scan(&id)
		if err == nil || !db.IsUniqueViolation(err) {
			break
		}
	}
	if err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminFormNew, "form:"+id.String(), map[string]any{"template": in.Template, "package": in.Package, "ref": in.ChannelRef})
	a, err := h.get(r.Context(), id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"form": a})
	return nil
}

func (h *Handler) cancel(w http.ResponseWriter, r *http.Request) error {
	return h.update(w, r, "cancel", `UPDATE order_forms SET status='cancelled' WHERE id=$1 AND status='open'`)
}

func (h *Handler) newCode(w http.ResponseWriter, r *http.Request) error {
	return h.update(w, r, "new_code", `UPDATE order_forms SET activation_code=$2, failed_attempts=0 WHERE id=$1 AND status='open'`, newCode())
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request, what, q string, args ...any) error {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), q, append([]any{id}, args...)...)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		if _, err := h.get(r.Context(), id); err != nil {
			return err
		}
		return httpx.NewError(http.StatusConflict, "FORM_NOT_OPEN", "Hanya formulir yang belum dikirim yang bisa diubah")
	}
	u := auth.UserFrom(r.Context())
	audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminFormEdit, "form:"+id.String(), map[string]any{"action": what})
	a, err := h.get(r.Context(), id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"form": a})
	return nil
}

// ---------------- admin access to form invitations ----------------

// AdminAccess lets an admin open and edit an invitation that came from an order form, as if they
// were its owner (all /invitations/{id} handlers are owner-scoped). Other invitations stay private.
// Changes made this way are audit-logged under the admin.
func (h *Handler) AdminAccess(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u := auth.UserFrom(r.Context())
		id, err := uuid.Parse(chi.URLParam(r, "id"))
		if u == nil || !u.IsAdmin || err != nil {
			next.ServeHTTP(w, r)
			return
		}
		var owner auth.User
		err = h.db.QueryRow(r.Context(), `SELECT o.id, o.email, o.name, o.auth_provider FROM invitations i
			JOIN order_forms f ON f.invitation_id=i.id JOIN users o ON o.id=i.owner_id WHERE i.id=$1`, id).
			Scan(&owner.ID, &owner.Email, &owner.Name, &owner.Provider)
		if err != nil || owner.ID == u.ID {
			if err != nil && !db.IsNoRows(err) {
				slog.ErrorContext(r.Context(), "admin access lookup", "err", err)
			}
			next.ServeHTTP(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminActAs, "invitation:"+id.String(),
				map[string]any{"method": r.Method, "path": r.URL.Path, "owner": owner.Email})
		}
		ctx := auth.ActAs(r.Context(), &owner, auth.ActingAdmin{AdminID: u.ID, AdminEmail: u.Email, OwnerEmail: owner.Email})
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
