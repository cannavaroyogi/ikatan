// Package account: personal data export and account deletion (UU PDP).
package account

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/storage"
	"ikatan.live/backend/internal/upload"
)

type Handler struct {
	db    *db.DB
	store storage.Storage
	auth  *auth.Service
}

func NewHandler(d *db.DB, s storage.Storage, a *auth.Service) *Handler {
	return &Handler{db: d, store: s, auth: a}
}

func (h *Handler) Routes(r chi.Router) {
	r.Get("/export", httpx.Handler(h.export))
	r.Delete("/", httpx.Handler(h.delete))
}

func (h *Handler) export(w http.ResponseWriter, r *http.Request) error {
	u := auth.UserFrom(r.Context())
	var out json.RawMessage
	err := h.db.QueryRow(r.Context(), `SELECT json_build_object(
		'user', (SELECT row_to_json(x) FROM (SELECT id, email, name, auth_provider, created_at FROM users WHERE id=$1) x),
		'invitations', COALESCE((SELECT json_agg(json_build_object(
			'invitation', (SELECT row_to_json(i2) FROM (SELECT id, slug, package_code, status, event_date, expires_at, created_at FROM invitations WHERE id=i.id) i2),
			'draft', (SELECT content FROM invitation_drafts WHERE invitation_id=i.id),
			'guests', COALESCE((SELECT json_agg(json_build_object('name', g.name, 'phone', g.phone, 'created_at', g.created_at)) FROM guests g WHERE g.invitation_id=i.id), '[]'),
			'rsvps', COALESCE((SELECT json_agg(json_build_object('name', v.name, 'attending', v.attending, 'pax', v.pax, 'at', v.updated_at)) FROM rsvps v WHERE v.invitation_id=i.id), '[]'),
			'wishes', COALESCE((SELECT json_agg(json_build_object('name', ws.name, 'message', ws.message, 'hidden', ws.is_hidden, 'at', ws.created_at)) FROM wishes ws WHERE ws.invitation_id=i.id), '[]'),
			'orders', COALESCE((SELECT json_agg(json_build_object('type', o.type, 'package', o.package_code, 'amount_idr', o.amount_idr, 'status', o.status, 'paid_at', o.paid_at)) FROM orders o WHERE o.invitation_id=i.id), '[]')
		)) FROM invitations i WHERE i.owner_id=$1), '[]'),
		'exported_at', now())`, u.ID).Scan(&out)
	if err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.ExportData, "user:"+u.ID.String(), nil)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="data-ikatan-`+time.Now().Format("20060102")+`.json"`)
	_, err = w.Write(out)
	return err
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) error {
	u := auth.UserFrom(r.Context())
	var in struct {
		Confirm string `json:"confirm"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	if in.Confirm != u.Email {
		return httpx.Validation(map[string]string{"confirm": "Ketik email Anda untuk konfirmasi"})
	}
	rows, err := h.db.Query(r.Context(), `SELECT m.raw_key, m.public_path, m.thumb_path, m.site_files FROM media m JOIN invitations i ON i.id=m.invitation_id WHERE i.owner_id=$1`, u.ID)
	if err != nil {
		return err
	}
	type obj struct {
		raw        string
		pub, thumb *string
		site       []byte
	}
	var objs []obj
	for rows.Next() {
		var o obj
		if err := rows.Scan(&o.raw, &o.pub, &o.thumb, &o.site); err != nil {
			rows.Close()
			return err
		}
		objs = append(objs, o)
	}
	rows.Close()
	if _, err := h.db.Exec(r.Context(), `DELETE FROM users WHERE id=$1`, u.ID); err != nil {
		return err
	}
	for _, o := range objs {
		upload.DeleteObjects(r.Context(), h.store, o.raw, o.pub, o.thumb, o.site)
	}
	audit.Log(r.Context(), h.db, r, nil, audit.DeleteAccount, "user:"+u.ID.String(), map[string]any{"invitations_media": len(objs)})
	h.auth.LogoutCurrent(w, r)
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}
