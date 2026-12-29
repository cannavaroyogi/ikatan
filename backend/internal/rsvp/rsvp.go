// Package rsvp: guest-facing public endpoints (invitation data, RSVP, wishes, .ics) and
// owner-facing recap/moderation/export.
package rsvp

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/guest"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/ratelimit"
)

type Handler struct {
	db   *db.DB
	invs *invitation.Service
	rl   *ratelimit.Limiter
}

func NewHandler(d *db.DB, invs *invitation.Service, rl *ratelimit.Limiter) *Handler {
	return &Handler{db: d, invs: invs, rl: rl}
}

type Wish struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	Message   string    `json:"message"`
	IsHidden  bool      `json:"is_hidden,omitempty"`
	Reported  int       `json:"reported_count,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// ---------------- public ----------------

func (h *Handler) PublicRoutes(r chi.Router) {
	r.Get("/invitations/{slug}", httpx.Handler(h.publicGet))
	r.Get("/invitations/{slug}/calendar.ics", httpx.Handler(h.ics))
	r.Post("/{slug}/rsvp", httpx.Handler(h.postRSVP))
	r.Post("/{slug}/wishes", httpx.Handler(h.postWish))
	r.Post("/{slug}/wishes/{wid}/report", httpx.Handler(h.reportWish))
}

// loadPublic resolves an active, published invitation + optional guest. Returns 404/410 errors as appropriate.
func (h *Handler) loadPublic(r *http.Request) (*invitation.Published, *guest.Resolved, error) {
	p, err := h.invs.GetPublished(r.Context(), chi.URLParam(r, "slug"))
	if err != nil {
		return nil, nil, err
	}
	g, err := guest.Resolve(r.Context(), h.db, p.ID, r.URL.Query().Get("g"))
	if err != nil {
		return nil, nil, err
	}
	return p, g, nil
}

func (h *Handler) visibleWishes(r *http.Request, invID uuid.UUID) ([]Wish, error) {
	rows, err := h.db.Query(r.Context(), `SELECT id, name, message, created_at FROM wishes
		WHERE invitation_id=$1 AND NOT is_hidden ORDER BY created_at DESC LIMIT 100`, invID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Wish{}
	for rows.Next() {
		var w Wish
		if err := rows.Scan(&w.ID, &w.Name, &w.Message, &w.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, w)
	}
	return out, rows.Err()
}

func (h *Handler) publicGet(w http.ResponseWriter, r *http.Request) error {
	p, g, err := h.loadPublic(r)
	if err != nil {
		return err
	}
	if p.Status == "expired" {
		httpx.JSON(w, http.StatusGone, map[string]any{"state": "expired"})
		return nil
	}
	if p.IsPrivate && g == nil {
		httpx.JSON(w, http.StatusForbidden, map[string]any{"state": "private"})
		return nil
	}
	resp := map[string]any{"state": "ok", "slug": p.Slug, "template": p.Template, "content": p.Content}
	if g != nil {
		resp["guest"] = map[string]any{"name": g.Name}
		var att *bool
		var pax *int
		err := h.db.QueryRow(r.Context(), `SELECT attending, pax FROM rsvps WHERE invitation_id=$1 AND guest_id=$2`, p.ID, g.ID).Scan(&att, &pax)
		if err == nil {
			resp["rsvp"] = map[string]any{"attending": att, "pax": pax}
		}
	}
	ws, err := h.visibleWishes(r, p.ID)
	if err != nil {
		return err
	}
	resp["wishes"] = ws
	httpx.JSON(w, http.StatusOK, resp)
	return nil
}

func (h *Handler) limit(r *http.Request, invID uuid.UUID, kind string) error {
	ok, err := h.rl.Allow(r.Context(), kind+":"+invID.String()+":"+httpx.ClientIP(r), ratelimit.PublicWrite)
	if err != nil {
		slog.Error("ratelimit", "err", err)
	}
	if !ok {
		return httpx.ErrRateLimited
	}
	return nil
}

func cleanName(s string) (string, bool) {
	s = strings.Join(strings.Fields(s), " ")
	return s, s != "" && utf8.RuneCountInString(s) <= 60
}

func (h *Handler) gate(r *http.Request) (*invitation.Published, *guest.Resolved, *invitation.Content, error) {
	p, g, err := h.loadPublic(r)
	if err != nil {
		return nil, nil, nil, err
	}
	if p.Status != "active" {
		return nil, nil, nil, httpx.NewError(http.StatusGone, "EXPIRED", "Undangan sudah tidak aktif")
	}
	if p.IsPrivate && g == nil {
		return nil, nil, nil, httpx.ErrForbidden
	}
	c, err := invitation.DecodeContent(p.Content)
	if err != nil {
		return nil, nil, nil, err
	}
	return p, g, c, nil
}

func (h *Handler) postRSVP(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Name      string `json:"name"`
		Attending bool   `json:"attending"`
		Pax       int    `json:"pax"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	p, g, c, err := h.gate(r)
	if err != nil {
		return err
	}
	if !c.RSVPEnabled {
		return httpx.ErrNotFound
	}
	if err := h.limit(r, p.ID, "rsvp"); err != nil {
		return err
	}
	if in.Attending && (in.Pax < 1 || in.Pax > 5) {
		return httpx.Validation(map[string]string{"pax": "Jumlah tamu 1–5 orang"})
	}
	if !in.Attending {
		in.Pax = 0
	}
	if g != nil {
		_, err = h.db.Exec(r.Context(), `INSERT INTO rsvps (invitation_id, guest_id, name, attending, pax) VALUES ($1,$2,$3,$4,$5)
			ON CONFLICT (invitation_id, guest_id) WHERE guest_id IS NOT NULL
			DO UPDATE SET attending=EXCLUDED.attending, pax=EXCLUDED.pax, updated_at=now()`, p.ID, g.ID, g.Name, in.Attending, in.Pax)
	} else {
		name, ok := cleanName(in.Name)
		if !ok {
			return httpx.Validation(map[string]string{"name": "Nama wajib diisi (maks. 60 karakter)"})
		}
		_, err = h.db.Exec(r.Context(), `INSERT INTO rsvps (invitation_id, name, attending, pax) VALUES ($1,$2,$3,$4)`, p.ID, name, in.Attending, in.Pax)
	}
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

var badWords = regexp.MustCompile(`(?i)\b(anjing|anjg|bangsat|bajingan|kontol|memek|ngentot|goblok|tolol|babi|keparat|brengsek|jancuk|asu|fuck|shit|bitch)\b`)

// FilterProfanity masks a small list of offensive words.
func FilterProfanity(s string) string {
	return badWords.ReplaceAllStringFunc(s, func(m string) string {
		return string([]rune(m)[0]) + strings.Repeat("*", utf8.RuneCountInString(m)-1)
	})
}

func (h *Handler) postWish(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Name    string `json:"name"`
		Message string `json:"message"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	p, g, c, err := h.gate(r)
	if err != nil {
		return err
	}
	if !c.WishesEnabled {
		return httpx.ErrNotFound
	}
	if err := h.limit(r, p.ID, "wish"); err != nil {
		return err
	}
	name := in.Name
	var gid *uuid.UUID
	if g != nil {
		name, gid = g.Name, &g.ID
	}
	name, ok := cleanName(name)
	fe := map[string]string{}
	if !ok {
		fe["name"] = "Nama wajib diisi (maks. 60 karakter)"
	}
	msg := strings.TrimSpace(in.Message)
	if msg == "" || utf8.RuneCountInString(msg) > 500 {
		fe["message"] = "Ucapan 1–500 karakter"
	}
	if len(fe) > 0 {
		return httpx.Validation(fe)
	}
	var wish Wish
	err = h.db.QueryRow(r.Context(), `INSERT INTO wishes (invitation_id, guest_id, name, message) VALUES ($1,$2,$3,$4)
		RETURNING id, name, message, created_at`, p.ID, gid, FilterProfanity(name), FilterProfanity(msg)).
		Scan(&wish.ID, &wish.Name, &wish.Message, &wish.CreatedAt)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"wish": wish})
	return nil
}

func (h *Handler) reportWish(w http.ResponseWriter, r *http.Request) error {
	p, _, _, err := h.gate(r)
	if err != nil {
		return err
	}
	if err := h.limit(r, p.ID, "report"); err != nil {
		return err
	}
	wid, err := invitation.ParseID(r, "wid")
	if err != nil {
		return err
	}
	if _, err := h.db.Exec(r.Context(), `UPDATE wishes SET reported_count=reported_count+1 WHERE id=$1 AND invitation_id=$2`, wid, p.ID); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

var tzOffset = map[string]string{"WIB": "+07:00", "WITA": "+08:00", "WIT": "+09:00", "": "+07:00"}

func icsEscape(s string) string {
	return strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\n", `\n`, "\r", "").Replace(s)
}

func (h *Handler) ics(w http.ResponseWriter, r *http.Request) error {
	p, _, c, err := h.gate(r)
	if err != nil {
		return err
	}
	var b strings.Builder
	b.WriteString("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//ikatan.live//undangan//ID\r\nCALSCALE:GREGORIAN\r\n")
	for i, e := range c.Events {
		start := e.Start
		if start == "" {
			start = "08:00"
		}
		st, err := time.Parse(time.RFC3339, e.Date+"T"+start+":00"+tzOffset[e.Timezone])
		if err != nil {
			continue
		}
		en := st.Add(2 * time.Hour)
		if e.End != "" {
			if t, err := time.Parse(time.RFC3339, e.Date+"T"+e.End+":00"+tzOffset[e.Timezone]); err == nil && t.After(st) {
				en = t
			}
		}
		loc := strings.TrimSpace(e.Venue + ", " + e.Address)
		fmt.Fprintf(&b, "BEGIN:VEVENT\r\nUID:%s-%d@ikatan.live\r\nDTSTAMP:%s\r\nDTSTART:%s\r\nDTEND:%s\r\nSUMMARY:%s\r\nLOCATION:%s\r\nDESCRIPTION:%s\r\nEND:VEVENT\r\n",
			p.Slug, i, time.Now().UTC().Format("20060102T150405Z"), st.UTC().Format("20060102T150405Z"), en.UTC().Format("20060102T150405Z"),
			icsEscape(e.Title+" · "+c.Bride.Nickname+" & "+c.Groom.Nickname), icsEscape(strings.Trim(loc, ", ")), icsEscape(e.MapsURL))
	}
	b.WriteString("END:VCALENDAR\r\n")
	w.Header().Set("Content-Type", "text/calendar; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="undangan-`+p.Slug+`.ics"`)
	_, err = w.Write([]byte(b.String()))
	return err
}

// ---------------- owner ----------------

func (h *Handler) OwnerRoutes(r chi.Router) {
	r.Get("/rsvps", httpx.Handler(h.listRSVPs))
	r.Get("/rsvps.csv", httpx.Handler(h.exportCSV))
	r.Get("/wishes", httpx.Handler(h.listWishes))
	r.Patch("/wishes/{wid}", httpx.Handler(h.moderateWish))
	r.Delete("/wishes/{wid}", httpx.Handler(h.deleteWish))
}

func (h *Handler) owned(r *http.Request) (uuid.UUID, error) {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return id, err
	}
	var x uuid.UUID
	err = h.db.QueryRow(r.Context(), `SELECT id FROM invitations WHERE id=$1 AND owner_id=$2`, id, auth.UserFrom(r.Context()).ID).Scan(&x)
	if db.IsNoRows(err) {
		return id, httpx.ErrNotFound
	}
	return id, err
}

type RSVP struct {
	ID        uuid.UUID  `json:"id"`
	Name      string     `json:"name"`
	Attending bool       `json:"attending"`
	Pax       int        `json:"pax"`
	ViaLink   bool       `json:"via_link"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
	GuestID   *uuid.UUID `json:"guest_id"`
}

func (h *Handler) rsvps(r *http.Request, id uuid.UUID) ([]RSVP, error) {
	rows, err := h.db.Query(r.Context(), `SELECT id, name, attending, pax, guest_id, created_at, updated_at FROM rsvps WHERE invitation_id=$1 ORDER BY updated_at DESC`, id)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (RSVP, error) {
		var v RSVP
		err := row.Scan(&v.ID, &v.Name, &v.Attending, &v.Pax, &v.GuestID, &v.CreatedAt, &v.UpdatedAt)
		v.ViaLink = v.GuestID != nil
		return v, err
	})
}

func (h *Handler) listRSVPs(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	list, err := h.rsvps(r, id)
	if err != nil {
		return err
	}
	sum := map[string]int{"attending": 0, "not_attending": 0, "pax": 0, "total": len(list)}
	for _, v := range list {
		if v.Attending {
			sum["attending"]++
			sum["pax"] += v.Pax
		} else {
			sum["not_attending"]++
		}
	}
	var guests int
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM guests WHERE invitation_id=$1`, id).Scan(&guests)
	sum["guests"] = guests
	httpx.JSON(w, http.StatusOK, map[string]any{"rsvps": list, "summary": sum})
	return nil
}

// csvSafe neutralises spreadsheet formula injection.
func csvSafe(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) {
		return "'" + s
	}
	return s
}

func (h *Handler) exportCSV(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	list, err := h.rsvps(r, id)
	if err != nil {
		return err
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="rekap-rsvp.csv"`)
	_, _ = w.Write([]byte("\xEF\xBB\xBF")) // BOM for Excel
	cw := csv.NewWriter(w)
	_ = cw.Write([]string{"Nama", "Kehadiran", "Jumlah tamu", "Lewat tautan personal", "Waktu"})
	for _, v := range list {
		att := "Tidak hadir"
		if v.Attending {
			att = "Hadir"
		}
		via := "Tidak"
		if v.ViaLink {
			via = "Ya"
		}
		_ = cw.Write([]string{csvSafe(v.Name), att, fmt.Sprint(v.Pax), via, v.UpdatedAt.In(time.FixedZone("WIB", 7*3600)).Format("2006-01-02 15:04")})
	}
	cw.Flush()
	return cw.Error()
}

func (h *Handler) listWishes(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	rows, err := h.db.Query(r.Context(), `SELECT id, name, message, is_hidden, reported_count, created_at FROM wishes WHERE invitation_id=$1 ORDER BY created_at DESC`, id)
	if err != nil {
		return err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Wish, error) {
		var x Wish
		return x, row.Scan(&x.ID, &x.Name, &x.Message, &x.IsHidden, &x.Reported, &x.CreatedAt)
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"wishes": list})
	return nil
}

func (h *Handler) moderateWish(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	wid, err := invitation.ParseID(r, "wid")
	if err != nil {
		return err
	}
	var in struct {
		IsHidden bool `json:"is_hidden"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), `UPDATE wishes SET is_hidden=$3 WHERE id=$1 AND invitation_id=$2`, wid, id, in.IsHidden)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

func (h *Handler) deleteWish(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	wid, err := invitation.ParseID(r, "wid")
	if err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), `DELETE FROM wishes WHERE id=$1 AND invitation_id=$2`, wid, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

var _ = json.Marshal
