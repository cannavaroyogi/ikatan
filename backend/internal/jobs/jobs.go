// Package jobs contains worker logic: media processing, email delivery, expiry & retention.
package jobs

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/mail"
	"ikatan.live/backend/internal/platform/queue"
	"ikatan.live/backend/internal/platform/storage"
	"ikatan.live/backend/internal/upload"
)

type Worker struct {
	DB            *db.DB
	Store         storage.Storage
	Queue         *queue.Queue
	Mail          mail.Sender
	RetentionDays int
	// AfterSweep runs at the end of every sweep (the worker uses it to remove story videos of deleted invitations).
	AfterSweep func(context.Context) error
}

func (w *Worker) Handle(ctx context.Context, j *queue.Job) error {
	switch j.Type {
	case queue.TypeProcessMedia:
		var p struct {
			MediaID string `json:"media_id"`
		}
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return nil // malformed: drop
		}
		id, err := uuid.Parse(p.MediaID)
		if err != nil {
			return nil
		}
		return w.ProcessMedia(ctx, id)
	case queue.TypeSendEmail:
		var m mail.Message
		if err := json.Unmarshal(j.Payload, &m); err != nil {
			return nil
		}
		return w.Mail.Send(ctx, m)
	}
	slog.Warn("unknown job", "type", j.Type)
	return nil
}

// ---------------- media ----------------

var errReject = errors.New("reject")

type rejectErr struct{ reason string }

func (e rejectErr) Error() string { return e.reason }
func (e rejectErr) Unwrap() error { return errReject }

// sniff checks magic bytes, never trusting the declared extension/content-type.
func sniff(kind string, head []byte) (string, error) {
	switch kind {
	case "photo":
		switch {
		case bytes.HasPrefix(head, []byte{0xFF, 0xD8, 0xFF}):
			return "jpeg", nil
		case bytes.HasPrefix(head, []byte("\x89PNG\r\n\x1a\n")):
			return "png", nil
		case len(head) >= 12 && string(head[0:4]) == "RIFF" && string(head[8:12]) == "WEBP":
			return "webp", nil
		}
		return "", rejectErr{"Bukan file gambar JPEG/PNG/WebP yang valid"}
	case "music":
		switch {
		case bytes.HasPrefix(head, []byte("ID3")), len(head) >= 2 && head[0] == 0xFF && head[1]&0xE0 == 0xE0:
			return "mp3", nil
		case len(head) >= 12 && string(head[4:8]) == "ftyp":
			return "m4a", nil
		}
		return "", rejectErr{"Bukan file audio MP3/M4A yang valid"}
	}
	return "", rejectErr{"Jenis file tidak dikenal"}
}

func resize(src image.Image, maxSide int) image.Image {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= maxSide && h <= maxSide {
		dst := image.NewRGBA(image.Rect(0, 0, w, h))
		draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
		return dst
	}
	if w >= h {
		h = h * maxSide / w
		w = maxSide
	} else {
		w = w * maxSide / h
		h = maxSide
	}
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, b, draw.Over, nil)
	return dst
}

func encodeJPEG(img image.Image) ([]byte, error) {
	var buf bytes.Buffer
	err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: 84})
	return buf.Bytes(), err
}

func (w *Worker) ProcessMedia(ctx context.Context, id uuid.UUID) error {
	var kind, rawKey string
	var size int64
	err := w.DB.QueryRow(ctx, `SELECT kind, raw_key, size_bytes FROM media WHERE id=$1 AND status='processing'`, id).Scan(&kind, &rawKey, &size)
	if db.IsNoRows(err) {
		return nil
	}
	if err != nil {
		return err
	}
	rc, n, err := w.Store.Get(ctx, rawKey)
	if errors.Is(err, storage.ErrNotFound) {
		return w.reject(ctx, id, rawKey, "File belum terunggah")
	}
	if err != nil {
		return err
	}
	data, err := io.ReadAll(io.LimitReader(rc, size+1))
	rc.Close()
	if err != nil {
		return err
	}
	if int64(len(data)) != size || n != size {
		return w.reject(ctx, id, rawKey, "Ukuran file tidak sesuai")
	}
	switch kind {
	case "video":
		return nil // transcoded by the render loop (reel.Renderer), never here
	case "site":
		return w.processSite(ctx, id, rawKey, data)
	}
	head := data
	if len(head) > 64 {
		head = head[:64]
	}
	format, err := sniff(kind, head)
	if err != nil {
		return w.reject(ctx, id, rawKey, err.Error())
	}
	pub := "media/" + id.String()
	var thumb *string
	if kind == "photo" {
		cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || cfg.Width*cfg.Height > 50_000_000 {
			return w.reject(ctx, id, rawKey, "Gambar rusak atau resolusi terlalu besar")
		}
		img, _, err := image.Decode(bytes.NewReader(data))
		if err != nil {
			return w.reject(ctx, id, rawKey, "Gambar tidak bisa dibaca")
		}
		// Re-encode drops EXIF/GPS and any trailing payload.
		full, err := encodeJPEG(resize(img, 1600))
		if err != nil {
			return err
		}
		small, err := encodeJPEG(resize(img, 480))
		if err != nil {
			return err
		}
		pub += ".jpg"
		tk := "media/" + id.String() + "_t.jpg"
		if err := w.Store.Put(ctx, pub, bytes.NewReader(full), int64(len(full)), "image/jpeg"); err != nil {
			return err
		}
		if err := w.Store.Put(ctx, tk, bytes.NewReader(small), int64(len(small)), "image/jpeg"); err != nil {
			return err
		}
		t := "/" + tk
		thumb = &t
	} else {
		pub += "." + format
		ct := map[string]string{"mp3": "audio/mpeg", "m4a": "audio/mp4"}[format]
		if err := w.Store.Put(ctx, pub, bytes.NewReader(data), int64(len(data)), ct); err != nil {
			return err
		}
	}
	if _, err := w.DB.Exec(ctx, `UPDATE media SET status='ready', public_path=$2, thumb_path=$3 WHERE id=$1`, id, "/"+pub, thumb); err != nil {
		return err
	}
	_ = w.Store.Delete(ctx, rawKey)
	slog.Info("media processed", "id", id, "kind", kind, "format", format)
	return nil
}

// processSite unpacks a customer's HTML page or ZIP into storage; it then waits for an admin's review.
func (w *Worker) processSite(ctx context.Context, id uuid.UUID, rawKey string, data []byte) error {
	files, err := upload.ExtractSite(data)
	var se upload.SiteError
	if errors.As(err, &se) {
		return w.reject(ctx, id, rawKey, se.Reason)
	}
	if err != nil {
		return err
	}
	index, err := upload.StoreSite(ctx, w.Store, id, files)
	if err != nil {
		return err
	}
	if _, err := w.DB.Exec(ctx, `UPDATE media SET status='ready', site_files=$2, review='pending' WHERE id=$1`, id, index); err != nil {
		return err
	}
	_ = w.Store.Delete(ctx, rawKey)
	slog.Info("site unpacked, waiting for review", "id", id, "files", len(files))
	return nil
}

func (w *Worker) reject(ctx context.Context, id uuid.UUID, rawKey, reason string) error {
	_ = w.Store.Delete(ctx, rawKey)
	_, err := w.DB.Exec(ctx, `UPDATE media SET status='rejected', reject_reason=$2 WHERE id=$1`, id, reason)
	slog.Warn("media rejected", "id", id, "reason", reason)
	return err
}

// ---------------- periodic ----------------

// Sweep marks expired invitations, purges data past retention, and cleans abandoned uploads.
func (w *Worker) Sweep(ctx context.Context) error {
	tag, err := w.DB.Exec(ctx, `UPDATE invitations SET status='expired', updated_at=now() WHERE status='active' AND expires_at < now()`)
	if err != nil {
		return err
	}
	if tag.RowsAffected() > 0 {
		slog.Info("invitations expired", "count", tag.RowsAffected())
	}

	// Retention: delete invitations (cascade: guests, rsvps, wishes, versions, media rows) N days after expiry.
	rows, err := w.DB.Query(ctx, `SELECT m.raw_key, m.public_path, m.thumb_path, m.site_files FROM media m JOIN invitations i ON i.id=m.invitation_id
		WHERE i.status='expired' AND i.expires_at < now() - make_interval(days => $1)`, w.RetentionDays)
	if err != nil {
		return err
	}
	var keys []string
	for rows.Next() {
		var raw string
		var pub, thumb *string
		var site []byte
		if err := rows.Scan(&raw, &pub, &thumb, &site); err != nil {
			rows.Close()
			return err
		}
		keys = append(keys, raw)
		keys = append(keys, upload.SiteFileKeys(site)...)
		for _, p := range []*string{pub, thumb} {
			if p != nil && len(*p) > 1 {
				keys = append(keys, (*p)[1:])
			}
		}
	}
	rows.Close()
	tag, err = w.DB.Exec(ctx, `DELETE FROM invitations WHERE status='expired' AND expires_at < now() - make_interval(days => $1)`, w.RetentionDays)
	if err != nil {
		return err
	}
	for _, k := range keys {
		_ = w.Store.Delete(ctx, k)
	}
	if tag.RowsAffected() > 0 {
		slog.Info("retention purge", "invitations", tag.RowsAffected(), "files", len(keys))
	}

	// Abandoned presigned uploads.
	rows, err = w.DB.Query(ctx, `DELETE FROM media WHERE status='pending' AND created_at < now() - interval '1 hour' RETURNING raw_key`)
	if err != nil {
		return err
	}
	for rows.Next() {
		var k string
		if rows.Scan(&k) == nil {
			_ = w.Store.Delete(ctx, k)
		}
	}
	rows.Close()
	return rows.Err()
}

// Run processes jobs until ctx is cancelled, sweeping every interval.
func (w *Worker) Run(ctx context.Context, sweepEvery time.Duration) {
	if err := w.Queue.RequeueStale(ctx); err != nil {
		slog.Error("requeue stale", "err", err)
	}
	go func() {
		t := time.NewTicker(sweepEvery)
		defer t.Stop()
		for {
			if err := w.Sweep(ctx); err != nil && ctx.Err() == nil {
				slog.Error("sweep", "err", err)
			}
			if w.AfterSweep != nil {
				if err := w.AfterSweep(ctx); err != nil && ctx.Err() == nil {
					slog.Error("after sweep", "err", err)
				}
			}
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
	for ctx.Err() == nil {
		j, raw, err := w.Queue.Next(ctx, 5*time.Second)
		if err != nil {
			if ctx.Err() == nil {
				slog.Error("queue next", "err", err)
				time.Sleep(time.Second)
			}
			continue
		}
		if j == nil {
			continue
		}
		jctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
		err = w.Handle(jctx, j)
		cancel()
		if err != nil {
			slog.Error("job failed", "type", j.Type, "attempt", j.Attempt, "err", err)
			if rerr := w.Queue.Retry(ctx, j, raw); rerr != nil {
				slog.Error("retry", "err", rerr)
			}
			continue
		}
		_ = w.Queue.Ack(ctx, raw)
	}
}

var _ = fmt.Sprintf
