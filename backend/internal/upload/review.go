package upload

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/mail"
	"ikatan.live/backend/internal/platform/queue"
)

// Admin review of "Desain Sendiri · HTML" uploads: nothing a customer uploads as HTML goes live until an admin has
// looked at it (phishing/malware on our domain). Mounted under /v1/admin/sites.

type SiteReview struct {
	ID         uuid.UUID  `json:"id"`
	Invitation uuid.UUID  `json:"invitation_id"`
	Slug       string     `json:"invitation_slug"`
	Couple     string     `json:"couple"`
	Owner      string     `json:"owner_email"`
	SizeBytes  int        `json:"size_bytes"`
	Files      int        `json:"files"`
	Review     string     `json:"review"`
	Note       *string    `json:"review_note"`
	CreatedAt  time.Time  `json:"created_at"`
	ReviewedAt *time.Time `json:"reviewed_at"`
	PreviewURL string     `json:"preview_url"`
}

// ReviewHandler needs the queue to email the owner and the base URL for the link in that email.
type ReviewHandler struct {
	DB      *db.DB
	Queue   *queue.Queue
	Secret  []byte
	BaseURL string
}

func (h *ReviewHandler) Routes(r chi.Router) {
	r.Get("/", httpx.Handler(h.list))
	r.Post("/{mid}/approve", httpx.Handler(h.decide(true)))
	r.Post("/{mid}/reject", httpx.Handler(h.decide(false)))
}

func (h *ReviewHandler) list(w http.ResponseWriter, r *http.Request) error {
	where := `m.review='pending'`
	if r.URL.Query().Get("status") == "all" {
		where = `m.review IS NOT NULL AND m.created_at > now() - interval '30 days'`
	}
	rows, err := h.DB.Query(r.Context(), `SELECT m.id, i.id, i.slug, COALESCE(d.content->'bride'->>'nickname','') || ' & ' || COALESCE(d.content->'groom'->>'nickname',''),
		u.email, m.size_bytes, COALESCE((SELECT count(*) FROM jsonb_object_keys(m.site_files)), 0), m.review, m.review_note, m.created_at, m.reviewed_at
		FROM media m JOIN invitations i ON i.id=m.invitation_id JOIN users u ON u.id=i.owner_id
		LEFT JOIN invitation_drafts d ON d.invitation_id=i.id
		WHERE m.kind='site' AND m.status='ready' AND `+where+` ORDER BY m.created_at LIMIT 100`)
	if err != nil {
		return err
	}
	defer rows.Close()
	now := time.Now()
	out := []SiteReview{}
	for rows.Next() {
		var s SiteReview
		if err := rows.Scan(&s.ID, &s.Invitation, &s.Slug, &s.Couple, &s.Owner, &s.SizeBytes, &s.Files, &s.Review, &s.Note, &s.CreatedAt, &s.ReviewedAt); err != nil {
			return err
		}
		s.PreviewURL = SitePreviewPath(h.Secret, s.ID, now)
		out = append(out, s)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"sites": out})
	return nil
}

func (h *ReviewHandler) decide(approve bool) func(http.ResponseWriter, *http.Request) error {
	return func(w http.ResponseWriter, r *http.Request) error {
		mid, err := uuid.Parse(chi.URLParam(r, "mid"))
		if err != nil {
			return httpx.ErrNotFound
		}
		var in struct {
			Note string `json:"note"`
		}
		if r.ContentLength != 0 {
			if err := httpx.Decode(r, &in); err != nil {
				return err
			}
		}
		in.Note = strings.TrimSpace(in.Note)
		if !approve && in.Note == "" {
			return httpx.Validation(map[string]string{"note": "Tulis alasan penolakan untuk pemilik undangan"})
		}
		if len([]rune(in.Note)) > 500 {
			return httpx.Validation(map[string]string{"note": "Maksimal 500 karakter"})
		}
		decision := "rejected"
		if approve {
			decision = "approved"
		}
		admin := auth.UserFrom(r.Context())
		var owner, slug string
		var inv uuid.UUID
		var note *string
		if in.Note != "" {
			note = &in.Note
		}
		err = h.DB.QueryRow(r.Context(), `UPDATE media m SET review=$2, review_note=$3, reviewed_at=now(), reviewed_by=$4
			FROM invitations i JOIN users u ON u.id=i.owner_id
			WHERE m.id=$1 AND m.kind='site' AND m.status='ready' AND m.review IS NOT NULL AND i.id=m.invitation_id
			RETURNING u.email, i.slug, i.id`, mid, decision, note, admin.ID).Scan(&owner, &slug, &inv)
		if db.IsNoRows(err) {
			return httpx.ErrNotFound
		}
		if err != nil {
			return err
		}
		audit.Log(r.Context(), h.DB, r, &admin.ID, audit.AdminSiteReview, "media:"+mid.String(), map[string]any{"decision": decision, "invitation": slug})
		link := h.BaseURL + "/dashboard/" + inv.String() + "?tab=edit"
		msg := mail.Message{To: owner}
		if approve {
			msg.Subject = "Desain undangan Anda disetujui — siap diterbitkan"
			msg.Body = fmt.Sprintf("Halo,\n\nDesain HTML untuk undangan %s sudah kami cek dan disetujui. Sekarang Anda bisa menerbitkannya:\n%s\n\nTerima kasih,\ntim Ikatan.live", slug, link)
		} else {
			msg.Subject = "Desain undangan Anda perlu diperbaiki"
			msg.Body = fmt.Sprintf("Halo,\n\nDesain HTML untuk undangan %s belum bisa kami tayangkan. Catatan dari tim kami:\n\n%s\n\nSilakan perbaiki lalu unggah ulang di:\n%s\n\nTerima kasih,\ntim Ikatan.live", slug, in.Note, link)
		}
		if err := h.Queue.Enqueue(r.Context(), queue.TypeSendEmail, msg); err != nil {
			return err
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"ok": true, "review": decision})
		return nil
	}
}
