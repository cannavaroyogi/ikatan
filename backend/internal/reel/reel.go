// Package reel exports a Motion Story invitation as a vertical MP4 ("story video") for WhatsApp/Instagram Stories.
//
// Flow: the owner asks for a video (POST …/reels) → a row is queued in reel_videos → the worker claims one row at a
// time and asks the renderer service (headless Chromium + ffmpeg) to film /render/reel/<id>?t=<token> on the web
// app → the MP4 comes back over HTTP and is stored as media/reel-<id>.mp4. The render page fetches its data from
// GET /v1/render/reel/<id>?t=<token>; the token is a short-lived HMAC, so the page works only while that row is
// being rendered and never exposes private invitations. A daily cleanup removes files after REEL_RETENTION_HOURS
// and keeps the total under REEL_MAX_TOTAL_MB so the media volume stays safe.
package reel

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/storage"
)

const (
	PerInvitationPerDay = 5  // requests per invitation per 24 h
	MaxQueued           = 30 // whole-site queue cap; beyond it new requests are refused for a while
	MaxAttempts         = 2
	tokenTTL            = 20 * time.Minute
	staleAfter          = 15 * time.Minute // a 'rendering' row older than this is assumed lost (worker restart)
	maxVideoBytes       = 120 << 20
)

var (
	ErrDisabled   = httpx.NewError(http.StatusServiceUnavailable, "REEL_DISABLED", "Fitur video sedang tidak tersedia")
	ErrNotStory   = httpx.NewError(http.StatusUnprocessableEntity, "REEL_NOT_STORY", "Video story hanya tersedia untuk tema koleksi Cerita Bergerak")
	ErrNotLive    = httpx.NewError(http.StatusUnprocessableEntity, "REEL_NOT_PUBLISHED", "Terbitkan undangan terlebih dahulu, lalu buat videonya")
	ErrDailyLimit = httpx.NewError(http.StatusTooManyRequests, "REEL_DAILY_LIMIT", fmt.Sprintf("Batas %d video per hari untuk undangan ini sudah tercapai, coba lagi besok", PerInvitationPerDay))
	ErrQueueFull  = httpx.NewError(http.StatusServiceUnavailable, "REEL_QUEUE_FULL", "Antrean video sedang penuh, coba lagi beberapa menit lagi")
)

// ---------------- token ----------------

func sign(secret []byte, id uuid.UUID, exp int64) string {
	m := hmac.New(sha256.New, secret)
	fmt.Fprintf(m, "reel-render|%s|%d", id, exp)
	return hex.EncodeToString(m.Sum(nil))
}

// Token returns "<exp>.<mac>" authorising the render page for one video until exp.
func Token(secret []byte, id uuid.UUID, now time.Time) string {
	exp := now.Add(tokenTTL).Unix()
	return strconv.FormatInt(exp, 10) + "." + sign(secret, id, exp)
}

func VerifyToken(secret []byte, id uuid.UUID, tok string, now time.Time) bool {
	e, mac, ok := strings.Cut(tok, ".")
	if !ok {
		return false
	}
	exp, err := strconv.ParseInt(e, 10, 64)
	if err != nil || now.Unix() > exp {
		return false
	}
	return hmac.Equal([]byte(mac), []byte(sign(secret, id, exp)))
}

// CleanGuestName trims, drops control characters and caps the name at 60 runes.
func CleanGuestName(s string) string {
	s = strings.Map(func(r rune) rune {
		switch {
		case unicode.IsSpace(r):
			return ' ' // tabs and newlines become spaces before the run of spaces is collapsed
		case unicode.IsControl(r):
			return -1
		}
		return r
	}, s)
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > 60 {
		s = strings.TrimSpace(string(r[:60]))
	}
	return s
}

// ---------------- HTTP ----------------

type Handler struct {
	DB  *db.DB
	Cfg *config.Config
}

type View struct {
	ID        uuid.UUID  `json:"id"`
	Status    string     `json:"status"`
	GuestName string     `json:"guest_name"`
	URL       *string    `json:"url"`
	SizeBytes *int64     `json:"size_bytes"`
	Position  int        `json:"position,omitempty"` // 1 = next in line (queued only)
	Error     *string    `json:"error"`
	CreatedAt time.Time  `json:"created_at"`
	ExpiresAt *time.Time `json:"expires_at"`
}

// OwnerRoutes mounts under /v1/invitations/{id}.
func (h *Handler) OwnerRoutes(r chi.Router) {
	r.Get("/reels", httpx.Handler(h.list))
	r.Post("/reels", httpx.Handler(h.create))
}

// PublicRoutes mounts under /v1/render (token-authorised, used only by the render page).
func (h *Handler) PublicRoutes(r chi.Router) {
	r.Get("/reel/{rid}", httpx.Handler(h.renderData))
}

func (h *Handler) owned(r *http.Request) (uuid.UUID, error) {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return id, err
	}
	var x uuid.UUID
	err = h.DB.QueryRow(r.Context(), `SELECT id FROM invitations WHERE id=$1 AND owner_id=$2`, id, auth.UserFrom(r.Context()).ID).Scan(&x)
	if db.IsNoRows(err) {
		return id, httpx.ErrNotFound
	}
	return id, err
}

const viewCols = `r.id, r.status, r.guest_name, r.public_path, r.size_bytes, r.error, r.created_at, r.expires_at,
	CASE WHEN r.status='queued' THEN (SELECT count(*) FROM reel_videos q WHERE q.status='queued' AND q.created_at <= r.created_at) ELSE 0 END`

func scanView(row interface{ Scan(...any) error }) (*View, error) {
	var v View
	var pos int64
	if err := row.Scan(&v.ID, &v.Status, &v.GuestName, &v.URL, &v.SizeBytes, &v.Error, &v.CreatedAt, &v.ExpiresAt, &pos); err != nil {
		return nil, err
	}
	v.Position = int(pos)
	return &v, nil
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	rows, err := h.DB.Query(r.Context(), `SELECT `+viewCols+` FROM reel_videos r WHERE r.invitation_id=$1 ORDER BY r.created_at DESC LIMIT 10`, id)
	if err != nil {
		return err
	}
	defer rows.Close()
	out := []*View{}
	for rows.Next() {
		v, err := scanView(rows)
		if err != nil {
			return err
		}
		out = append(out, v)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"reels": out, "enabled": h.Cfg.RenderURL != "", "retention_hours": h.Cfg.ReelRetentionHours})
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	id, err := h.owned(r)
	if err != nil {
		return err
	}
	var in struct {
		GuestName string `json:"guest_name"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	if h.Cfg.RenderURL == "" {
		return ErrDisabled
	}
	ctx := r.Context()
	tx, err := h.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	// lock the invitation row so two quick clicks can't both pass the checks below
	var status, collection string
	var published int
	err = tx.QueryRow(ctx, `SELECT i.status, i.published_version, COALESCE(t.collection, '') FROM invitations i
		LEFT JOIN invitation_versions v ON v.invitation_id=i.id AND v.version=i.published_version
		LEFT JOIN templates t ON t.id=v.template_id
		WHERE i.id=$1 FOR UPDATE OF i`, id).Scan(&status, &published, &collection)
	if err != nil {
		return err
	}
	if published == 0 || status != "active" {
		return ErrNotLive
	}
	if collection != "cerita" {
		return ErrNotStory
	}
	// one job at a time per invitation: return the one already waiting
	if v, err := scanView(tx.QueryRow(ctx, `SELECT `+viewCols+` FROM reel_videos r WHERE r.invitation_id=$1 AND r.status IN ('queued','rendering') ORDER BY r.created_at LIMIT 1`, id)); err == nil {
		httpx.JSON(w, http.StatusOK, map[string]any{"reel": v})
		return nil
	} else if !db.IsNoRows(err) {
		return err
	}
	var today, queued int
	if err := tx.QueryRow(ctx, `SELECT (SELECT count(*) FROM reel_videos WHERE invitation_id=$1 AND created_at > now() - interval '24 hours'),
		(SELECT count(*) FROM reel_videos WHERE status='queued')`, id).Scan(&today, &queued); err != nil {
		return err
	}
	if today >= PerInvitationPerDay {
		return ErrDailyLimit
	}
	if queued >= MaxQueued {
		return ErrQueueFull
	}
	var rid uuid.UUID
	if err := tx.QueryRow(ctx, `INSERT INTO reel_videos (invitation_id, requested_by, guest_name) VALUES ($1,$2,$3) RETURNING id`,
		id, auth.UserFrom(ctx).ID, CleanGuestName(in.GuestName)).Scan(&rid); err != nil {
		return err
	}
	v, err := scanView(tx.QueryRow(ctx, `SELECT `+viewCols+` FROM reel_videos r WHERE r.id=$1`, rid))
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	slog.InfoContext(ctx, "reel queued", "reel", rid, "invitation", id, "position", v.Position)
	httpx.JSON(w, http.StatusCreated, map[string]any{"reel": v})
	return nil
}

// renderData gives the render page what it needs to film one video: the published content and template.
func (h *Handler) renderData(w http.ResponseWriter, r *http.Request) error {
	rid, err := uuid.Parse(chi.URLParam(r, "rid"))
	if err != nil || !VerifyToken(h.Cfg.GuestTokenSecret, rid, r.URL.Query().Get("t"), time.Now()) {
		return httpx.ErrNotFound
	}
	var out struct {
		Template  string          `json:"template"`
		Slug      string          `json:"slug"`
		GuestName string          `json:"guest_name"`
		Content   json.RawMessage `json:"content"`
	}
	err = h.DB.QueryRow(r.Context(), `SELECT t.slug, i.slug, rv.guest_name, v.content FROM reel_videos rv
		JOIN invitations i ON i.id=rv.invitation_id
		JOIN invitation_versions v ON v.invitation_id=i.id AND v.version=i.published_version
		JOIN templates t ON t.id=v.template_id
		WHERE rv.id=$1 AND rv.status='rendering'`, rid).Scan(&out.Template, &out.Slug, &out.GuestName, &out.Content)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	w.Header().Set("Cache-Control", "no-store")
	httpx.JSON(w, http.StatusOK, out)
	return nil
}

// ---------------- worker side ----------------

// Renderer claims queued videos one at a time and films them through the renderer service.
type Renderer struct {
	DB    *db.DB
	Store storage.Storage
	Cfg   *config.Config
	HTTP  *http.Client
	Poll  time.Duration
}

func Key(id uuid.UUID) string { return "media/reel-" + id.String() + ".mp4" }

// Run processes the queue until ctx ends. It is a separate loop from the Redis job queue so a long render
// never holds up emails or photo processing.
func (r *Renderer) Run(ctx context.Context) {
	if r.Cfg.RenderURL == "" {
		slog.Info("reel renderer disabled (RENDER_URL empty)")
		return
	}
	if r.Poll == 0 {
		r.Poll = 4 * time.Second
	}
	for ctx.Err() == nil {
		// story videos and customer video uploads share the renderer, so one loop takes turns between them
		worked, err := r.Step(ctx)
		if err != nil && ctx.Err() == nil {
			slog.Error("reel step", "err", err)
		}
		if !worked {
			worked, err = r.StepTranscode(ctx)
			if err != nil && ctx.Err() == nil {
				slog.Error("transcode step", "err", err)
			}
		}
		if !worked {
			select {
			case <-ctx.Done():
			case <-time.After(r.Poll):
			}
		}
	}
}

// Step recovers lost jobs, claims the oldest queued video and renders it. It reports whether it did any work.
func (r *Renderer) Step(ctx context.Context) (bool, error) {
	if _, err := r.DB.Exec(ctx, `UPDATE reel_videos SET status=CASE WHEN attempts >= $1 THEN 'failed' ELSE 'queued' END,
		error=CASE WHEN attempts >= $1 THEN 'Proses terhenti, silakan coba buat ulang' ELSE error END, finished_at=CASE WHEN attempts >= $1 THEN now() END
		WHERE status='rendering' AND started_at < now() - make_interval(secs => $2)`, MaxAttempts, staleAfter.Seconds()); err != nil {
		return false, err
	}
	var id uuid.UUID
	var attempts int
	err := r.DB.QueryRow(ctx, `UPDATE reel_videos SET status='rendering', started_at=now(), attempts=attempts+1
		WHERE id=(SELECT id FROM reel_videos WHERE status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
		RETURNING id, attempts`).Scan(&id, &attempts)
	if db.IsNoRows(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	t0 := time.Now()
	size, err := r.render(ctx, id)
	if err != nil {
		if ctx.Err() != nil {
			// shutting down: put it back without spending an attempt
			_, _ = r.DB.Exec(context.Background(), `UPDATE reel_videos SET status='queued', attempts=attempts-1 WHERE id=$1 AND status='rendering'`, id)
			return true, nil
		}
		slog.Error("reel render failed", "reel", id, "attempt", attempts, "err", err)
		if attempts < MaxAttempts {
			_, err = r.DB.Exec(ctx, `UPDATE reel_videos SET status='queued' WHERE id=$1`, id)
		} else {
			_, err = r.DB.Exec(ctx, `UPDATE reel_videos SET status='failed', finished_at=now(), error='Video gagal dibuat, silakan coba lagi' WHERE id=$1`, id)
		}
		return true, err
	}
	_, err = r.DB.Exec(ctx, `UPDATE reel_videos SET status='done', public_path=$2, size_bytes=$3, finished_at=now(), error=NULL,
		expires_at=now() + make_interval(hours => $4) WHERE id=$1`, id, "/"+Key(id), size, r.Cfg.ReelRetentionHours)
	slog.Info("reel rendered", "reel", id, "bytes", size, "seconds", int(time.Since(t0).Seconds()))
	if err == nil {
		err = r.enforceCap(ctx) // a burst of renders must not wait for the nightly cleanup to respect the cap
	}
	return true, err
}

func (r *Renderer) render(ctx context.Context, id uuid.UUID) (int64, error) {
	page := r.Cfg.WebInternalURL + "/render/reel/" + id.String() + "?t=" + Token(r.Cfg.GuestTokenSecret, id, time.Now())
	body, _ := json.Marshal(map[string]string{"url": page})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.Cfg.RenderURL+"/render", bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	hc := r.HTTP
	if hc == nil {
		hc = &http.Client{Timeout: 10 * time.Minute}
	}
	res, err := hc.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK || res.Header.Get("Content-Type") != "video/mp4" {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 300))
		return 0, fmt.Errorf("renderer %d: %s", res.StatusCode, strings.TrimSpace(string(msg)))
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, maxVideoBytes+1))
	if err != nil {
		return 0, err
	}
	if len(data) > maxVideoBytes || len(data) < 1024 || string(data[4:8]) != "ftyp" {
		return 0, fmt.Errorf("renderer returned an unexpected file (%d bytes)", len(data))
	}
	if err := r.Store.Put(ctx, Key(id), bytes.NewReader(data), int64(len(data)), "video/mp4"); err != nil {
		return 0, err
	}
	return int64(len(data)), nil
}

// expire removes the files of the given videos and marks them expired.
func (r *Renderer) expire(ctx context.Context, ids []uuid.UUID) error {
	for _, id := range ids {
		if err := r.Store.Delete(ctx, Key(id)); err != nil && !errors.Is(err, storage.ErrNotFound) {
			return err
		}
		if _, err := r.DB.Exec(ctx, `UPDATE reel_videos SET status='expired', public_path=NULL WHERE id=$1`, id); err != nil {
			return err
		}
	}
	return nil
}

func (r *Renderer) ids(ctx context.Context, q string, args ...any) ([]uuid.UUID, error) {
	rows, err := r.DB.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// enforceCap expires the oldest finished videos until the total is under REEL_MAX_TOTAL_MB.
func (r *Renderer) enforceCap(ctx context.Context) error {
	ids, err := r.ids(ctx, `SELECT id FROM (SELECT id, created_at, sum(size_bytes) OVER (ORDER BY created_at DESC) AS running
		FROM reel_videos WHERE status='done') x WHERE running > $1 ORDER BY created_at`, int64(r.Cfg.ReelMaxTotalMB)<<20)
	if err != nil || len(ids) == 0 {
		return err
	}
	slog.Info("reel cap: expiring oldest videos", "count", len(ids))
	return r.expire(ctx, ids)
}

// RemoveOrphans deletes the files of videos whose invitation is gone. Cheap; the worker runs it every sweep.
func (r *Renderer) RemoveOrphans(ctx context.Context) error {
	ids, err := r.ids(ctx, `SELECT id FROM reel_videos WHERE invitation_id IS NULL AND status IN ('done','queued','rendering')`)
	if err != nil || len(ids) == 0 {
		return err
	}
	if err := r.expire(ctx, ids); err != nil {
		return err
	}
	slog.Info("reel orphans removed", "count", len(ids))
	return nil
}

// Cleanup is the daily cleanse: expire finished videos past retention, respect the storage cap, remove orphans
// and drop old bookkeeping rows.
func (r *Renderer) Cleanup(ctx context.Context) error {
	ids, err := r.ids(ctx, `SELECT id FROM reel_videos WHERE status='done' AND expires_at < now()`)
	if err != nil {
		return err
	}
	if err := r.expire(ctx, ids); err != nil {
		return err
	}
	if err := r.enforceCap(ctx); err != nil {
		return err
	}
	if err := r.RemoveOrphans(ctx); err != nil {
		return err
	}
	tag, err := r.DB.Exec(ctx, `DELETE FROM reel_videos WHERE status IN ('expired','failed') AND created_at < now() - interval '30 days'`)
	if err != nil {
		return err
	}
	slog.Info("reel cleanup", "expired", len(ids), "rows_deleted", tag.RowsAffected())
	return nil
}

var wib = time.FixedZone("WIB", 7*3600)

// NextCleanup is the next 03:00 WIB after now.
func NextCleanup(now time.Time) time.Time {
	n := now.In(wib)
	t := time.Date(n.Year(), n.Month(), n.Day(), 3, 0, 0, 0, wib)
	if !t.After(n) {
		t = t.AddDate(0, 0, 1)
	}
	return t
}

// RunCleanup runs Cleanup at start-up (catching up after downtime) and then every day at 03:00 WIB; a failed run is
// retried after 5 minutes.
func (r *Renderer) RunCleanup(ctx context.Context) {
	for {
		wait := time.Until(NextCleanup(time.Now()))
		if err := r.Cleanup(ctx); err != nil && ctx.Err() == nil {
			slog.Error("reel cleanup", "err", err)
			wait = 5 * time.Minute // e.g. the API had not run the migration yet when the worker started
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
	}
}

// ---------------- customer videos ("Desain Sendiri · Video") ----------------

const (
	transcodeStale = 25 * time.Minute
	maxPosterBytes = 5 << 20
)

// TranscodeError is a renderer verdict about the customer's file (unreadable, too long…), shown to them.
type TranscodeError struct{ Reason string }

func (e TranscodeError) Error() string { return e.Reason }

// StepTranscode claims the oldest uploaded video, has the renderer convert it to a 720p H.264 MP4 plus a poster
// frame, and stores both. It reports whether it did any work.
func (r *Renderer) StepTranscode(ctx context.Context) (bool, error) {
	if _, err := r.DB.Exec(ctx, `UPDATE media SET status='rejected', reject_reason='Proses video terhenti, silakan unggah ulang'
		WHERE kind='video' AND status='transcoding' AND processing_started_at < now() - make_interval(secs => $1)`, transcodeStale.Seconds()); err != nil {
		return false, err
	}
	var id uuid.UUID
	var rawKey string
	err := r.DB.QueryRow(ctx, `UPDATE media SET status='transcoding', processing_started_at=now()
		WHERE id=(SELECT id FROM media WHERE kind='video' AND status='processing' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
		RETURNING id, raw_key`).Scan(&id, &rawKey)
	if db.IsNoRows(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	t0 := time.Now()
	err = r.transcode(ctx, id, rawKey)
	var te TranscodeError
	switch {
	case err == nil:
		_ = r.Store.Delete(ctx, rawKey)
		slog.Info("video transcoded", "media", id, "seconds", int(time.Since(t0).Seconds()))
		return true, nil
	case ctx.Err() != nil:
		_, _ = r.DB.Exec(context.Background(), `UPDATE media SET status='processing' WHERE id=$1 AND status='transcoding'`, id)
		return true, nil
	case errors.As(err, &te):
		_ = r.Store.Delete(ctx, rawKey)
		_, err = r.DB.Exec(ctx, `UPDATE media SET status='rejected', reject_reason=$2 WHERE id=$1`, id, te.Reason)
		return true, err
	default:
		slog.Error("video transcode failed", "media", id, "err", err)
		_ = r.Store.Delete(ctx, rawKey)
		_, err = r.DB.Exec(ctx, `UPDATE media SET status='rejected', reject_reason='Video gagal diproses. Coba unggah ulang, atau ekspor ulang sebagai MP4.' WHERE id=$1`, id)
		return true, err
	}
}

func sniffVideo(head []byte) bool {
	return len(head) >= 12 && string(head[4:8]) == "ftyp" || // MP4 / MOV
		len(head) >= 4 && head[0] == 0x1A && head[1] == 0x45 && head[2] == 0xDF && head[3] == 0xA3 // WebM / Matroska
}

// post sends body to a renderer endpoint and returns the answer of the expected type.
func (r *Renderer) post(ctx context.Context, endpoint, wantType string, body io.Reader, size int64, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.Cfg.RenderURL+endpoint, body)
	if err != nil {
		return nil, err
	}
	req.ContentLength = size
	req.Header.Set("Content-Type", "application/octet-stream")
	hc := r.HTTP
	if hc == nil {
		hc = &http.Client{Timeout: 25 * time.Minute}
	}
	res, err := hc.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusUnprocessableEntity {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 300))
		return nil, TranscodeError{strings.TrimSpace(string(msg))}
	}
	if res.StatusCode != http.StatusOK || res.Header.Get("Content-Type") != wantType {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 300))
		return nil, fmt.Errorf("renderer %s %d: %s", endpoint, res.StatusCode, strings.TrimSpace(string(msg)))
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > limit {
		return nil, fmt.Errorf("renderer %s: answer too large", endpoint)
	}
	return data, nil
}

func (r *Renderer) transcode(ctx context.Context, id uuid.UUID, rawKey string) error {
	rc, size, err := r.Store.Get(ctx, rawKey)
	if errors.Is(err, storage.ErrNotFound) {
		return TranscodeError{"File belum terunggah sempurna, silakan unggah ulang"}
	}
	if err != nil {
		return err
	}
	defer rc.Close()
	head := make([]byte, 16)
	n, _ := io.ReadFull(rc, head)
	if !sniffVideo(head[:n]) {
		return TranscodeError{"Bukan file video MP4/MOV/WebM yang valid"}
	}
	mp4, err := r.post(ctx, "/transcode", "video/mp4", io.MultiReader(bytes.NewReader(head[:n]), rc), size, maxVideoBytes)
	if err != nil {
		return err
	}
	if len(mp4) < 1024 || string(mp4[4:8]) != "ftyp" {
		return errors.New("renderer returned an unexpected video")
	}
	poster, err := r.post(ctx, "/poster", "image/jpeg", bytes.NewReader(mp4), int64(len(mp4)), maxPosterBytes)
	if err != nil {
		return err
	}
	vk, pk := "media/"+id.String()+".mp4", "media/"+id.String()+"_p.jpg"
	if err := r.Store.Put(ctx, vk, bytes.NewReader(mp4), int64(len(mp4)), "video/mp4"); err != nil {
		return err
	}
	if err := r.Store.Put(ctx, pk, bytes.NewReader(poster), int64(len(poster)), "image/jpeg"); err != nil {
		return err
	}
	_, err = r.DB.Exec(ctx, `UPDATE media SET status='ready', public_path=$2, thumb_path=$3, size_bytes=$4 WHERE id=$1`, id, "/"+vk, "/"+pk, len(mp4))
	return err
}
