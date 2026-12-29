package upload

// "Desain Sendiri · HTML": the customer's own HTML page (or a ZIP of a small static site) is unpacked into storage and
// served from /media/site/<id>/<key>/<path>. Every response carries `Content-Security-Policy: sandbox …` without
// allow-same-origin, so the page runs in an opaque origin: it can run its own scripts but cannot read our cookies or
// storage or call our API as the visitor, even when opened directly. <key> is "pub" once an admin has approved the
// design, or a short-lived HMAC preview token for the owner and admins before that; relative links keep the key.

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/storage"
)

const (
	MaxSiteBytes      = 20 << 20 // the uploaded .html or .zip
	MaxSiteFiles      = 400
	MaxSiteUnpacked   = 80 << 20
	MaxSiteFileBytes  = 25 << 20
	sitePreviewTTL    = 2 * time.Hour
	siteSandbox       = "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
	siteCSP           = siteSandbox + "; frame-ancestors 'self'"
	sitePublicCaching = "public, max-age=300"
)

// SiteTypes are the file types a site may contain; anything else in a ZIP is skipped.
var SiteTypes = map[string]string{
	".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json",
	".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
	".avif": "image/avif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
	".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
	".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav",
	".mp4": "video/mp4", ".webm": "video/webm", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
}

// SiteFile maps one path of the site to its storage key and content type (media.site_files).
type SiteFile struct {
	Key  string `json:"k"`
	Type string `json:"t"`
}

// SiteError is a problem with the customer's file, shown to them as the reject reason.
type SiteError struct{ Reason string }

func (e SiteError) Error() string { return e.Reason }

func looksLikeHTML(b []byte) bool {
	head := strings.ToLower(string(bytes.TrimLeft(bytes.TrimPrefix(b[:min(len(b), 2048)], []byte("\xef\xbb\xbf")), " \t\r\n")))
	return strings.HasPrefix(head, "<!doctype html") || strings.HasPrefix(head, "<html") || strings.HasPrefix(head, "<head") ||
		strings.HasPrefix(head, "<!--") && strings.Contains(head, "<html")
}

// cleanSitePath normalises a path inside the ZIP; ok=false for anything that escapes the site or is junk.
func cleanSitePath(p string) (string, bool) {
	p = strings.ReplaceAll(p, "\\", "/")
	if strings.HasPrefix(p, "/") || strings.Contains(p, "\x00") {
		return "", false
	}
	c := path.Clean(p)
	if c == "." || c == ".." || strings.HasPrefix(c, "../") || len(c) > 300 {
		return "", false
	}
	for _, seg := range strings.Split(c, "/") {
		if strings.HasPrefix(seg, ".") || seg == "__MACOSX" {
			return "", false // hidden files, .DS_Store, macOS resource forks
		}
	}
	return c, true
}

// ExtractSite turns an uploaded HTML page or ZIP into files keyed by their path in the site. It never trusts the
// ZIP's own size fields (zip bombs): every entry is read through a limit.
func ExtractSite(data []byte) (map[string][]byte, error) {
	if looksLikeHTML(data) {
		return map[string][]byte{"index.html": data}, nil
	}
	if !bytes.HasPrefix(data, []byte("PK\x03\x04")) {
		return nil, SiteError{"Bukan file HTML atau ZIP yang valid"}
	}
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, SiteError{"File ZIP rusak atau tidak bisa dibaca"}
	}
	files := map[string][]byte{}
	var total int64
	for _, f := range zr.File {
		if f.FileInfo().IsDir() {
			continue
		}
		p, ok := cleanSitePath(f.Name)
		if !ok {
			continue
		}
		if _, ok := SiteTypes[strings.ToLower(path.Ext(p))]; !ok {
			continue // .psd, .php, .exe …: not part of a static invitation page
		}
		if len(files) >= MaxSiteFiles {
			return nil, SiteError{fmt.Sprintf("Maksimal %d file dalam ZIP", MaxSiteFiles)}
		}
		rc, err := f.Open()
		if err != nil {
			return nil, SiteError{"File ZIP rusak atau tidak bisa dibaca"}
		}
		b, err := io.ReadAll(io.LimitReader(rc, MaxSiteFileBytes+1))
		rc.Close()
		if err != nil {
			return nil, SiteError{"File ZIP rusak atau tidak bisa dibaca"}
		}
		if len(b) > MaxSiteFileBytes {
			return nil, SiteError{fmt.Sprintf("File %s terlalu besar (maksimal 25 MB per file)", path.Base(p))}
		}
		if total += int64(len(b)); total > MaxSiteUnpacked {
			return nil, SiteError{"Isi ZIP terlalu besar (maksimal 80 MB setelah diekstrak)"}
		}
		files[p] = b
	}
	if _, ok := files["index.html"]; !ok {
		// a ZIP of a folder: everything sits under one top folder
		top := ""
		for p := range files {
			seg, _, ok := strings.Cut(p, "/")
			if !ok || (top != "" && seg != top) {
				top = ""
				break
			}
			top = seg
		}
		if top != "" {
			if _, ok := files[top+"/index.html"]; ok {
				moved := make(map[string][]byte, len(files))
				for p, b := range files {
					moved[strings.TrimPrefix(p, top+"/")] = b
				}
				files = moved
			}
		}
	}
	if _, ok := files["index.html"]; !ok {
		return nil, SiteError{"ZIP harus berisi index.html (di folder paling luar)"}
	}
	return files, nil
}

// SiteKey is where one file of a site is stored: our own key shape, independent of the customer's file names.
func SiteKey(mid uuid.UUID, i int, p string) string {
	return fmt.Sprintf("site/%s/%d%s", mid, i, strings.ToLower(path.Ext(p)))
}

// SiteFileKeys lists the storage keys of a site from media.site_files (for deletion).
func SiteFileKeys(siteFiles []byte) []string {
	if len(siteFiles) == 0 {
		return nil
	}
	var m map[string]SiteFile
	if json.Unmarshal(siteFiles, &m) != nil {
		return nil
	}
	keys := make([]string, 0, len(m))
	for _, f := range m {
		keys = append(keys, f.Key)
	}
	return keys
}

// ---------------- preview tokens ----------------

func siteMAC(secret []byte, mid uuid.UUID, exp int64) string {
	m := hmac.New(sha256.New, secret)
	fmt.Fprintf(m, "site-preview|%s|%d", mid, exp)
	return hex.EncodeToString(m.Sum(nil))
}

// SitePreviewPath is a link to a not-yet-approved site, valid for two hours.
func SitePreviewPath(secret []byte, mid uuid.UUID, now time.Time) string {
	exp := now.Add(sitePreviewTTL).Unix()
	return "/media/site/" + mid.String() + "/" + strconv.FormatInt(exp, 10) + "." + siteMAC(secret, mid, exp) + "/index.html"
}

func validPreview(secret []byte, mid uuid.UUID, key string, now time.Time) bool {
	e, mac, ok := strings.Cut(key, ".")
	if !ok {
		return false
	}
	exp, err := strconv.ParseInt(e, 10, 64)
	if err != nil || now.Unix() > exp {
		return false
	}
	return hmac.Equal([]byte(mac), []byte(siteMAC(secret, mid, exp)))
}

// ---------------- serving ----------------

// ServeSite handles GET /media/site/{mid}/{key}/*.
func ServeSite(d *db.DB, s storage.Storage, secret []byte) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		// even our 404s are sandboxed documents
		h.Set("Content-Security-Policy", siteCSP)
		h.Set("X-Frame-Options", "SAMEORIGIN")
		h.Set("Referrer-Policy", "no-referrer") // a preview token must never leak to third-party assets
		// the page runs in an opaque origin, so its own fonts and module scripts are cross-origin loads
		h.Set("Access-Control-Allow-Origin", "*")
		mid, err := uuid.Parse(chi.URLParam(r, "mid"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		key := chi.URLParam(r, "key")
		var review *string
		var filesJSON []byte
		err = d.QueryRow(r.Context(), `SELECT review, site_files FROM media WHERE id=$1 AND kind='site' AND status='ready'`, mid).Scan(&review, &filesJSON)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		public := key == "pub"
		if public && (review == nil || *review != "approved") || !public && !validPreview(secret, mid, key, time.Now()) {
			http.NotFound(w, r)
			return
		}
		var files map[string]SiteFile
		if json.Unmarshal(filesJSON, &files) != nil {
			http.NotFound(w, r)
			return
		}
		rest := chi.URLParam(r, "*")
		if u, err := url.PathUnescape(rest); err == nil {
			rest = u
		}
		p := path.Clean("/" + rest)[1:]
		if p == "" || strings.HasSuffix(rest, "/") {
			p = path.Join(p, "index.html")
		}
		f, ok := files[p]
		if !ok {
			f, ok = files[path.Join(p, "index.html")]
		}
		if !ok {
			http.NotFound(w, r)
			return
		}
		rc, size, err := s.Get(r.Context(), f.Key)
		if err != nil {
			if errors.Is(err, storage.ErrNotFound) {
				http.NotFound(w, r)
				return
			}
			http.Error(w, "error", http.StatusInternalServerError)
			return
		}
		defer rc.Close()
		h.Set("Content-Type", f.Type)
		h.Set("Content-Length", strconv.FormatInt(size, 10))
		h.Set("X-Robots-Tag", "noindex, nofollow")
		if public {
			h.Set("Cache-Control", sitePublicCaching)
		} else {
			h.Set("Cache-Control", "private, no-store")
		}
		if rs, ok := rc.(io.ReadSeeker); ok {
			http.ServeContent(w, r, path.Base(p), time.Time{}, rs)
			return
		}
		_, _ = io.Copy(w, rc)
	}
}

// StoreSite writes the extracted files and returns the site_files JSON.
func StoreSite(ctx context.Context, s storage.Storage, mid uuid.UUID, files map[string][]byte) ([]byte, error) {
	m := make(map[string]SiteFile, len(files))
	i := 0
	for p, b := range files {
		k := SiteKey(mid, i, p)
		i++
		t := SiteTypes[strings.ToLower(path.Ext(p))]
		if err := s.Put(ctx, k, bytes.NewReader(b), int64(len(b)), t); err != nil {
			for _, f := range m {
				_ = s.Delete(ctx, f.Key)
			}
			return nil, err
		}
		m[p] = SiteFile{Key: k, Type: t}
	}
	return json.Marshal(m)
}
