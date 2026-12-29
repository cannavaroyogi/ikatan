// Package upload issues presigned upload URLs, tracks media, and serves processed public media.
package upload

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/queue"
	"ikatan.live/backend/internal/platform/storage"
)

const (
	MaxPhotoBytes = 5 << 20
	MaxMusicBytes = 10 << 20
	MaxPhotos     = 20 // gallery (12) + dedicated photo slots (cover, couple, event, closing…)
	MaxMusic      = 2
	MaxVideoBytes = 90 << 20 // Cloudflare caps a request at 100 MB
	MaxDesigns    = 3        // video or site files per invitation (the owner deletes old ones to upload more)
	presignTTL    = 5 * time.Minute
)

var allowed = map[string]map[string]bool{
	"photo": {"image/jpeg": true, "image/png": true, "image/webp": true},
	"music": {"audio/mpeg": true, "audio/mp4": true, "audio/x-m4a": true, "audio/m4a": true},
	"video": {"video/mp4": true, "video/quicktime": true, "video/webm": true},
	"site":  {"text/html": true, "application/zip": true, "application/x-zip-compressed": true},
}

var maxBytes = map[string]int64{"photo": MaxPhotoBytes, "music": MaxMusicBytes, "video": MaxVideoBytes, "site": MaxSiteBytes}
var maxCount = map[string]int{"photo": MaxPhotos, "music": MaxMusic, "video": MaxDesigns, "site": MaxDesigns}

type Media struct {
	ID           uuid.UUID `json:"id"`
	Kind         string    `json:"kind"`
	Status       string    `json:"status"`
	PublicPath   *string   `json:"public_path"`
	ThumbPath    *string   `json:"thumb_path"`
	RejectReason *string   `json:"reject_reason"`
	CreatedAt    time.Time `json:"created_at"`
	// site only: admin review state, and a two-hour preview link for the owner
	Review     *string `json:"review,omitempty"`
	ReviewNote *string `json:"review_note,omitempty"`
	PreviewURL string  `json:"preview_url,omitempty"`
}

type Handler struct {
	db     *db.DB
	store  storage.Storage
	queue  *queue.Queue
	secret []byte // signs site preview links
}

func NewHandler(d *db.DB, s storage.Storage, q *queue.Queue, secret []byte) *Handler {
	return &Handler{db: d, store: s, queue: q, secret: secret}
}

func (h *Handler) Routes(r chi.Router) {
	r.Get("/media", httpx.Handler(h.list))
	r.Post("/uploads", httpx.Handler(h.create))
	r.Post("/uploads/{mid}/complete", httpx.Handler(h.complete))
	r.Delete("/media/{mid}", httpx.Handler(h.delete))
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

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	rows, err := h.db.Query(r.Context(), `SELECT id, kind, status, public_path, thumb_path, reject_reason, created_at, review, review_note
		FROM media WHERE invitation_id=$1 AND status <> 'pending' ORDER BY created_at`, id)
	if err != nil {
		return err
	}
	now := time.Now()
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Media, error) {
		var m Media
		err := row.Scan(&m.ID, &m.Kind, &m.Status, &m.PublicPath, &m.ThumbPath, &m.RejectReason, &m.CreatedAt, &m.Review, &m.ReviewNote)
		if err == nil && m.Kind == "site" && m.Status == "ready" {
			m.PreviewURL = SitePreviewPath(h.secret, m.ID, now)
		}
		return m, err
	})
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"media": list})
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	var in struct {
		Kind        string `json:"kind"`
		ContentType string `json:"content_type"`
		Size        int64  `json:"size"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	types, ok := allowed[in.Kind]
	if !ok || !types[in.ContentType] {
		return httpx.Validation(map[string]string{"file": "Hanya JPEG/PNG/WebP (foto), MP3/M4A (musik), MP4/MOV/WebM (video), atau HTML/ZIP (desain)"})
	}
	if max := maxBytes[in.Kind]; in.Size <= 0 || in.Size > max {
		return httpx.Validation(map[string]string{"file": fmt.Sprintf("Ukuran maksimal %d MB untuk file ini", max>>20)})
	}
	mid := uuid.New()
	rawKey := "raw/" + mid.String()
	err = h.db.WithTx(r.Context(), func(tx pgx.Tx) error {
		if _, err := tx.Exec(r.Context(), `SELECT 1 FROM invitations WHERE id=$1 FOR UPDATE`, id); err != nil {
			return err
		}
		var n int
		if err := tx.QueryRow(r.Context(), `SELECT count(*) FROM media WHERE invitation_id=$1 AND kind=$2 AND status <> 'rejected'
			AND NOT (status='pending' AND created_at < now() - interval '15 minutes')`, id, in.Kind).Scan(&n); err != nil {
			return err
		}
		if n >= maxCount[in.Kind] {
			return httpx.NewError(http.StatusConflict, "MEDIA_LIMIT", "Batas jumlah file tercapai. Hapus file lama dulu.")
		}
		_, err := tx.Exec(r.Context(), `INSERT INTO media (id, invitation_id, kind, content_type, size_bytes, raw_key) VALUES ($1,$2,$3,$4,$5,$6)`,
			mid, id, in.Kind, in.ContentType, in.Size, rawKey)
		return err
	})
	if err != nil {
		return err
	}
	ps, err := h.store.PresignPut(r.Context(), rawKey, in.ContentType, in.Size, presignTTL)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"media_id": mid, "upload": ps})
	return nil
}

func (h *Handler) complete(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	mid, err := invitation.ParseID(r, "mid")
	if err != nil {
		return err
	}
	var kind string
	err = h.db.QueryRow(r.Context(), `UPDATE media SET status='processing' WHERE id=$1 AND invitation_id=$2 AND status='pending' RETURNING kind`, mid, id).Scan(&kind)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	if kind == "video" {
		// videos are transcoded one at a time by the worker's render loop, not by the Redis job queue
		httpx.JSON(w, http.StatusAccepted, map[string]any{"ok": true, "status": "processing"})
		return nil
	}
	if err := h.queue.Enqueue(r.Context(), queue.TypeProcessMedia, map[string]string{"media_id": mid.String()}); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusAccepted, map[string]any{"ok": true, "status": "processing"})
	return nil
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	mid, err := invitation.ParseID(r, "mid")
	if err != nil {
		return err
	}
	var raw string
	var pub, thumb *string
	var site []byte
	err = h.db.QueryRow(r.Context(), `DELETE FROM media WHERE id=$1 AND invitation_id=$2 AND status <> 'transcoding'
		RETURNING raw_key, public_path, thumb_path, site_files`, mid, id).Scan(&raw, &pub, &thumb, &site)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	DeleteObjects(r.Context(), h.store, raw, pub, thumb, site)
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

// DeleteObjects removes stored files for a media row (best effort), including every file of an HTML site.
func DeleteObjects(ctx context.Context, s storage.Storage, raw string, pub, thumb *string, siteFiles []byte) {
	keys := []string{raw}
	for _, p := range []*string{pub, thumb} {
		if p != nil {
			keys = append(keys, strings.TrimPrefix(*p, "/"))
		}
	}
	keys = append(keys, SiteFileKeys(siteFiles)...)
	for _, k := range keys {
		if err := s.Delete(ctx, k); err != nil {
			slog.Warn("delete object", "key", k, "err", err)
		}
	}
}

// LocalPut handles PUT /v1/uploads/local (presigned, local driver only).
func LocalPut(l *storage.Local) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		key, size, err := l.VerifyPut(r)
		if err != nil || !strings.HasPrefix(key, "raw/") {
			httpx.Fail(w, r, httpx.NewError(http.StatusForbidden, "UPLOAD_DENIED", "Tautan upload tidak valid atau kedaluwarsa"))
			return
		}
		// a 90 MB video from a phone takes minutes; the server's 60 s read timeout is for everything else
		_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(20 * time.Minute))
		r.Body = http.MaxBytesReader(w, r.Body, size)
		if err := l.Put(r.Context(), key, r.Body, size, r.Header.Get("Content-Type")); err != nil {
			httpx.Fail(w, r, httpx.NewError(http.StatusBadRequest, "UPLOAD_FAILED", "Upload gagal"))
			return
		}
		w.WriteHeader(http.StatusOK)
	}
}

// ServeMedia streams processed public media: GET /media/{file}. Only the media/ prefix is reachable.
func ServeMedia(s storage.Storage) http.HandlerFunc {
	types := map[string]string{".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4"}
	const longWrite = 30 * time.Minute // a video on a slow phone connection outlasts the server's 60 s write timeout
	return func(w http.ResponseWriter, r *http.Request) {
		name := chi.URLParam(r, "file")
		ct, ok := types[path.Ext(name)]
		if !ok || strings.Contains(name, "/") {
			http.NotFound(w, r)
			return
		}
		rc, size, err := s.Get(r.Context(), "media/"+name)
		if errors.Is(err, storage.ErrNotFound) {
			http.NotFound(w, r)
			return
		}
		if err != nil {
			httpx.Fail(w, r, err)
			return
		}
		defer rc.Close()
		h := w.Header()
		h.Set("Content-Type", ct)
		h.Set("Content-Length", strconv.FormatInt(size, 10))
		h.Set("Cache-Control", "public, max-age=31536000, immutable")
		h.Set("Content-Security-Policy", "default-src 'none'; sandbox")
		h.Del("X-Robots-Tag")
		if path.Ext(name) == ".mp4" {
			_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(longWrite))
			// story videos are deleted after a few days: let the browser save it with a friendly name, cache briefly
			h.Set("Cache-Control", "public, max-age=3600")
			if r.URL.Query().Get("download") == "1" {
				h.Set("Content-Disposition", `attachment; filename="video-undangan-ikatan.mp4"`)
			}
		}
		if rs, ok := rc.(io.ReadSeeker); ok {
			http.ServeContent(w, r, name, time.Time{}, rs)
			return
		}
		_, _ = io.Copy(w, rc)
	}
}
