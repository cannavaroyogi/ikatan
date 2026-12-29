// Package admin: internal tools — templates, transactions/refunds, audit log, reported content.
package admin

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

type Handler struct{ db *db.DB }

func NewHandler(d *db.DB) *Handler { return &Handler{db: d} }

func (h *Handler) Routes(r chi.Router) {
	r.Get("/stats", httpx.Handler(h.stats))
	r.Get("/templates", httpx.Handler(h.templates))
	r.Patch("/templates/{tid}", httpx.Handler(h.updateTemplate))
	r.Get("/orders", httpx.Handler(h.orders))
	r.Post("/orders/{id}/refund", httpx.Handler(h.refund))
	r.Get("/audit-logs", httpx.Handler(h.auditLogs))
	r.Get("/reported-wishes", httpx.Handler(h.reported))
	r.Patch("/wishes/{id}", httpx.Handler(h.moderate))
}

type Template struct {
	ID         int16  `json:"id"`
	Slug       string `json:"slug"`
	Name       string `json:"name"`
	Tier       string `json:"tier"`
	Collection string `json:"collection"`
	IsActive   bool   `json:"is_active"`
	Usage      int    `json:"usage"`
}

func (h *Handler) templates(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT t.id, t.slug, t.name, t.tier, t.collection, t.is_active, count(i.id)
		FROM templates t LEFT JOIN invitations i ON i.template_id=t.id GROUP BY t.id ORDER BY t.id`)
	if err != nil {
		return err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Template, error) {
		var t Template
		return t, row.Scan(&t.ID, &t.Slug, &t.Name, &t.Tier, &t.Collection, &t.IsActive, &t.Usage)
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"templates": list})
	return nil
}

var validCollection = map[string]bool{"klasik": true, "animasi": true, "foto": true, "ilustrasi": true, "cerita": true}

func (h *Handler) updateTemplate(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Tier       *string `json:"tier"`
		Collection *string `json:"collection"`
		IsActive   *bool   `json:"is_active"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	if in.Tier != nil && *in.Tier != "classic" && *in.Tier != "premium" {
		return httpx.Validation(map[string]string{"tier": "classic atau premium"})
	}
	if in.Collection != nil && !validCollection[*in.Collection] {
		return httpx.Validation(map[string]string{"collection": "klasik, animasi, foto atau ilustrasi"})
	}
	tid := chi.URLParam(r, "tid")
	tag, err := h.db.Exec(r.Context(), `UPDATE templates SET tier=COALESCE($2, tier), is_active=COALESCE($3, is_active), collection=COALESCE($4, collection) WHERE id::text=$1`, tid, in.Tier, in.IsActive, in.Collection)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	u := auth.UserFrom(r.Context())
	audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminTemplate, "template:"+tid, map[string]any{"tier": in.Tier, "is_active": in.IsActive, "collection": in.Collection})
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

type Order struct {
	ID         uuid.UUID  `json:"id"`
	Invitation string     `json:"invitation_slug"`
	Owner      string     `json:"owner_email"`
	Type       string     `json:"type"`
	Package    string     `json:"package"`
	Amount     int        `json:"amount_idr"`
	Status     string     `json:"status"`
	Gateway    string     `json:"gateway"`
	PaidAt     *time.Time `json:"paid_at"`
	CreatedAt  time.Time  `json:"created_at"`
}

func (h *Handler) orders(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT o.id, i.slug, u.email, o.type, o.package_code, o.amount_idr, o.status, o.gateway, o.paid_at, o.created_at
		FROM orders o JOIN invitations i ON i.id=o.invitation_id JOIN users u ON u.id=i.owner_id
		ORDER BY o.created_at DESC LIMIT 200`)
	if err != nil {
		return err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Order, error) {
		var o Order
		return o, row.Scan(&o.ID, &o.Invitation, &o.Owner, &o.Type, &o.Package, &o.Amount, &o.Status, &o.Gateway, &o.PaidAt, &o.CreatedAt)
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"orders": list})
	return nil
}

// refund (manual): marks the order refunded and reverts its effect on the invitation.
func (h *Handler) refund(w http.ResponseWriter, r *http.Request) error {
	oid, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	var typ string
	var invID uuid.UUID
	err = h.db.WithTx(r.Context(), func(tx pgx.Tx) error {
		var status string
		if err := tx.QueryRow(r.Context(), `SELECT type, invitation_id, status FROM orders WHERE id=$1 FOR UPDATE`, oid).Scan(&typ, &invID, &status); err != nil {
			if db.IsNoRows(err) {
				return httpx.ErrNotFound
			}
			return err
		}
		if status != "paid" {
			return httpx.NewError(http.StatusConflict, "NOT_PAID", "Hanya order berstatus paid yang bisa di-refund")
		}
		if _, err := tx.Exec(r.Context(), `UPDATE orders SET status='refunded' WHERE id=$1`, oid); err != nil {
			return err
		}
		var q string
		if typ == "new" {
			q = `UPDATE invitations SET paid_at=NULL, package_code='basic', status='draft', updated_at=now() WHERE id=$1`
		} else {
			q = `UPDATE invitations SET package_code='basic', updated_at=now() WHERE id=$1`
		}
		_, err := tx.Exec(r.Context(), q, invID)
		return err
	})
	if err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	audit.Log(r.Context(), h.db, r, &u.ID, audit.Refund, "order:"+oid.String(), map[string]any{"type": typ, "invitation": invID})
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

type AuditEntry struct {
	ID        int64           `json:"id"`
	Actor     *string         `json:"actor_email"`
	Action    string          `json:"action"`
	Target    string          `json:"target"`
	IP        string          `json:"ip"`
	Meta      json.RawMessage `json:"meta"`
	CreatedAt time.Time       `json:"created_at"`
}

func (h *Handler) auditLogs(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT a.id, u.email, a.action, a.target, a.ip, a.meta, a.created_at
		FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 200`)
	if err != nil {
		return err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (AuditEntry, error) {
		var a AuditEntry
		return a, row.Scan(&a.ID, &a.Actor, &a.Action, &a.Target, &a.IP, &a.Meta, &a.CreatedAt)
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"logs": list})
	return nil
}

type Reported struct {
	ID         uuid.UUID `json:"id"`
	Invitation string    `json:"invitation_slug"`
	Name       string    `json:"name"`
	Message    string    `json:"message"`
	Reported   int       `json:"reported_count"`
	IsHidden   bool      `json:"is_hidden"`
	CreatedAt  time.Time `json:"created_at"`
}

func (h *Handler) reported(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT w.id, i.slug, w.name, w.message, w.reported_count, w.is_hidden, w.created_at
		FROM wishes w JOIN invitations i ON i.id=w.invitation_id WHERE w.reported_count > 0 ORDER BY w.reported_count DESC, w.created_at DESC LIMIT 200`)
	if err != nil {
		return err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Reported, error) {
		var x Reported
		return x, row.Scan(&x.ID, &x.Invitation, &x.Name, &x.Message, &x.Reported, &x.IsHidden, &x.CreatedAt)
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"wishes": list})
	return nil
}

func (h *Handler) moderate(w http.ResponseWriter, r *http.Request) error {
	wid, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		IsHidden     *bool `json:"is_hidden"`
		ClearReports bool  `json:"clear_reports"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	tag, err := h.db.Exec(r.Context(), `UPDATE wishes SET is_hidden=COALESCE($2,is_hidden),
		reported_count=CASE WHEN $3 THEN 0 ELSE reported_count END WHERE id=$1`, wid, in.IsHidden, in.ClearReports)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound
	}
	u := auth.UserFrom(r.Context())
	audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminWish, "wish:"+wid.String(), map[string]any{"is_hidden": in.IsHidden, "clear": in.ClearReports})
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}
