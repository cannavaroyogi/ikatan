package app_test

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ikatan.live/backend/internal/jobs"
	"ikatan.live/backend/internal/platform/queue"
	"ikatan.live/backend/internal/reel"
	"ikatan.live/backend/internal/upload"
)

// uploadFile runs the presign → PUT → complete flow and returns the media id.
func uploadFile(t *testing.T, c *client, inv, kind, ct string, data []byte) string {
	t.Helper()
	st, out := c.do("POST", "/v1/invitations/"+inv+"/uploads", map[string]any{"kind": kind, "content_type": ct, "size": len(data)})
	if st != 201 {
		t.Fatalf("presign %s: %d %v", kind, st, out)
	}
	up := out["upload"].(map[string]any)
	req, _ := http.NewRequest("PUT", up["url"].(string), bytes.NewReader(data))
	req.Header.Set("Content-Type", ct)
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != 200 {
		t.Fatalf("put: %v %v", err, res)
	}
	res.Body.Close()
	mid := out["media_id"].(string)
	if st, out := c.do("POST", "/v1/invitations/"+inv+"/uploads/"+mid+"/complete", nil); st != 202 {
		t.Fatalf("complete %d %v", st, out)
	}
	return mid
}

func drainJobs(t *testing.T) {
	w := &jobs.Worker{DB: deps.DB, Store: deps.Store, Queue: queue.New(deps.Redis), Mail: deps.Mail}
	for {
		j, raw, err := w.Queue.Next(context.Background(), 200*1e6)
		if err != nil || j == nil {
			return
		}
		_ = w.Handle(context.Background(), j)
		_ = w.Queue.Ack(context.Background(), raw)
	}
}

func mediaOf(t *testing.T, c *client, inv, id string) map[string]any {
	_, out := c.do("GET", "/v1/invitations/"+inv+"/media", nil)
	for _, x := range out["media"].([]any) {
		if m := x.(map[string]any); m["id"] == id {
			return m
		}
	}
	t.Fatalf("media %s not listed", id)
	return nil
}

// setCustom points the draft at a design file.
func setCustom(t *testing.T, c *client, inv, mid string) {
	_, d := c.do("GET", "/v1/invitations/"+inv+"/draft", nil)
	content := d["content"].(map[string]any)
	content["custom"] = map[string]any{"media_id": mid}
	if st, out := c.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 200 {
		t.Fatalf("save draft %d %v", st, out)
	}
}

func get(t *testing.T, path string) (*http.Response, string) {
	res, err := http.Get(srv.URL + path)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(res.Body)
	res.Body.Close()
	return res, string(b)
}

func zipOf(t *testing.T, files map[string]string) []byte {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, body := range files {
		f, err := zw.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		f.Write([]byte(body))
	}
	zw.Close()
	return buf.Bytes()
}

func TestExtractSite(t *testing.T) {
	files, err := upload.ExtractSite(zipOf(t, map[string]string{
		"undangan/index.html": "<!doctype html><p>hi</p>", "undangan/css/style.css": "p{}", "undangan/../../evil.html": "x",
		"undangan/.DS_Store": "x", "__MACOSX/undangan/._index.html": "x", "undangan/run.php": "<?php", "undangan/Foto Kami.JPG": "jpg",
	}))
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 3 || files["index.html"] == nil || files["css/style.css"] == nil || files["Foto Kami.JPG"] == nil {
		keys := []string{}
		for k := range files {
			keys = append(keys, k)
		}
		t.Fatalf("extracted %v", keys)
	}
	if _, err := upload.ExtractSite(zipOf(t, map[string]string{"page.html": "<html></html>"})); err == nil || !strings.Contains(err.Error(), "index.html") {
		t.Fatalf("zip without index.html: %v", err)
	}
	if _, err := upload.ExtractSite([]byte("\xef\xbb\xbf  <!DOCTYPE html><html>single page</html>")); err != nil {
		t.Fatalf("single html page: %v", err)
	}
	if _, err := upload.ExtractSite([]byte("GIF89a not html")); err == nil {
		t.Fatal("random file must be rejected")
	}
}

func TestCustomHTMLDesign(t *testing.T) {
	freshOTPBudget()
	a := login(t, "custom-html@example.com")

	// the Rp15.000 package only covers our "Desain Sendiri" templates
	sage := createInv(t, a, "sage")
	if st, out := a.do("POST", "/v1/invitations/"+sage+"/orders", map[string]any{"type": "new", "package": "custom"}); st != 422 {
		t.Fatalf("custom package on a theme: %d %v", st, out)
	}

	inv := createInv(t, a, "desain-html")
	pay(t, a, inv, "new", "custom")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 422 || errCode(out) != "CUSTOM_DESIGN_MISSING" {
		t.Fatalf("publish without a design: %d %v", st, out)
	}
	mid := uploadFile(t, a, inv, "site", "application/zip", zipOf(t, map[string]string{
		"index.html":    `<!doctype html><link rel="stylesheet" href="css/style.css"><h1>Rani &amp; Dimas</h1>`,
		"css/style.css": "h1{color:red}",
	}))
	drainJobs(t)
	m := mediaOf(t, a, inv, mid)
	if m["status"] != "ready" || m["review"] != "pending" || m["preview_url"] == nil {
		t.Fatalf("site after processing: %v", m)
	}
	preview := m["preview_url"].(string)
	res, body := get(t, preview)
	if res.StatusCode != 200 || !strings.Contains(body, "Rani") || !strings.Contains(res.Header.Get("Content-Security-Policy"), "sandbox allow-scripts") ||
		strings.Contains(res.Header.Get("Content-Security-Policy"), "allow-same-origin") || res.Header.Get("Referrer-Policy") != "no-referrer" {
		t.Fatalf("preview: %d %v", res.StatusCode, res.Header)
	}
	if res, body := get(t, strings.TrimSuffix(preview, "index.html")+"css/style.css"); res.StatusCode != 200 || body != "h1{color:red}" || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/css") {
		t.Fatalf("relative asset: %d %q", res.StatusCode, body)
	}
	pub := "/media/site/" + mid + "/pub/index.html"
	if res, _ := get(t, pub); res.StatusCode != 404 {
		t.Fatalf("unapproved site must not be public: %d", res.StatusCode)
	}
	if res, _ := get(t, "/media/site/"+mid+"/1.deadbeef/index.html"); res.StatusCode != 404 {
		t.Fatalf("forged preview token: %d", res.StatusCode)
	}

	setCustom(t, a, inv, mid)
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 409 || errCode(out) != "CUSTOM_DESIGN_IN_REVIEW" {
		t.Fatalf("publish before review: %d %v", st, out)
	}

	// admin review: users can't, a rejection needs a reason, approval emails the owner
	if st, _ := a.do("GET", "/v1/admin/sites", nil); st != 404 { // admin routes are invisible to users
		t.Fatalf("non-admin review list: %d", st)
	}
	admin := login(t, "admin@example.com")
	_, out := admin.do("GET", "/v1/admin/sites", nil)
	found := false
	for _, x := range out["sites"].([]any) {
		s := x.(map[string]any)
		if s["id"] == mid {
			found = s["owner_email"] == "custom-html@example.com" && s["files"] == float64(2) && s["preview_url"] != nil
		}
	}
	if !found {
		t.Fatalf("pending site not in admin list: %v", out)
	}
	if st, out := admin.do("POST", "/v1/admin/sites/"+mid+"/reject", map[string]any{}); st != 422 {
		t.Fatalf("reject without note: %d %v", st, out)
	}
	deps.Redis.Del(context.Background(), "q:jobs")
	if st, out := admin.do("POST", "/v1/admin/sites/"+mid+"/approve", nil); st != 200 {
		t.Fatalf("approve: %d %v", st, out)
	}
	if n, _ := deps.Redis.LLen(context.Background(), "q:jobs").Result(); n != 1 {
		t.Fatalf("approval email not queued (%d jobs)", n)
	}
	drainJobs(t)

	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish after approval: %d %v", st, out)
	}
	_, out = a.do("GET", "/v1/invitations/"+inv, nil)
	slug := out["invitation"].(map[string]any)["slug"].(string)
	_, out = newClient(t).do("GET", "/v1/public/invitations/"+slug, nil)
	custom := out["content"].(map[string]any)["custom"].(map[string]any)
	if custom["src"] != pub {
		t.Fatalf("published src %v", custom)
	}
	res, _ = get(t, pub)
	if res.StatusCode != 200 || res.Header.Get("X-Frame-Options") != "SAMEORIGIN" || !strings.Contains(res.Header.Get("Content-Security-Policy"), "frame-ancestors 'self'") {
		t.Fatalf("public site: %d %v", res.StatusCode, res.Header)
	}

	// the cheap package can't be moved onto one of our themes
	a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": "sage"})
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 403 || errCode(out) != "PACKAGE_CUSTOM_ONLY" {
		t.Fatalf("custom package on a theme: %d %v", st, out)
	}

	// deleting the design removes every file of the site
	a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": "desain-html"})
	if st, _ := a.do("DELETE", "/v1/invitations/"+inv+"/media/"+mid, nil); st != 200 {
		t.Fatalf("delete site %d", st)
	}
	if res, _ := get(t, pub); res.StatusCode != 404 {
		t.Fatalf("deleted site still served: %d", res.StatusCode)
	}
}

func TestCustomVideoDesign(t *testing.T) {
	freshOTPBudget()
	ctx := context.Background()
	a := login(t, "custom-video@example.com")
	inv := createInv(t, a, "desain-video")
	pay(t, a, inv, "new", "custom")

	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		switch r.URL.Path {
		case "/transcode":
			if !bytes.Contains(b, []byte("ftyp")) {
				w.WriteHeader(422)
				w.Write([]byte("File ini tidak berisi video yang bisa dibaca"))
				return
			}
			w.Header().Set("Content-Type", "video/mp4")
			w.Write(fakeMP4)
		case "/poster":
			w.Header().Set("Content-Type", "image/jpeg")
			w.Write([]byte("\xff\xd8\xff poster"))
		}
	}))
	defer fake.Close()
	cfg := deps.Cfg
	old := cfg.RenderURL
	cfg.RenderURL = fake.URL
	defer func() { cfg.RenderURL = old }()
	rr := &reel.Renderer{DB: deps.DB, Store: deps.Store, Cfg: cfg}

	video := append([]byte("\x00\x00\x00\x20ftypqt  "), make([]byte, 2048)...)
	deps.Redis.Del(ctx, "q:jobs") // login OTP emails
	mid := uploadFile(t, a, inv, "video", "video/quicktime", video)
	if n, _ := deps.Redis.LLen(ctx, "q:jobs").Result(); n != 0 {
		t.Fatalf("videos must not go through the Redis job queue (%d jobs)", n)
	}
	setCustom(t, a, inv, mid)
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 409 || errCode(out) != "CUSTOM_DESIGN_PROCESSING" {
		t.Fatalf("publish while processing: %d %v", st, out)
	}
	if worked, err := rr.StepTranscode(ctx); !worked || err != nil {
		t.Fatalf("transcode: %v %v", worked, err)
	}
	m := mediaOf(t, a, inv, mid)
	if m["status"] != "ready" || m["public_path"] != "/media/"+mid+".mp4" || m["thumb_path"] != "/media/"+mid+"_p.jpg" {
		t.Fatalf("video after transcode: %v", m)
	}
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish: %d %v", st, out)
	}
	_, out := a.do("GET", "/v1/invitations/"+inv, nil)
	slug := out["invitation"].(map[string]any)["slug"].(string)
	_, out = newClient(t).do("GET", "/v1/public/invitations/"+slug, nil)
	custom := out["content"].(map[string]any)["custom"].(map[string]any)
	if custom["src"] != "/media/"+mid+".mp4" || custom["poster"] != "/media/"+mid+"_p.jpg" {
		t.Fatalf("published video %v", custom)
	}
	if res, _ := get(t, "/media/"+mid+".mp4"); res.StatusCode != 200 || res.Header.Get("Content-Type") != "video/mp4" {
		t.Fatalf("serve video %d", res.StatusCode)
	}

	// not a video: rejected with the renderer's reason (here caught by our own sniffing first)
	bad := uploadFile(t, a, inv, "video", "video/mp4", []byte("<html>not a video at all, just pretending to be one</html>"))
	rr.StepTranscode(ctx)
	if m := mediaOf(t, a, inv, bad); m["status"] != "rejected" || !strings.Contains(m["reject_reason"].(string), "video") {
		t.Fatalf("bad video: %v", m)
	}
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/uploads", map[string]any{"kind": "video", "content_type": "video/mp4", "size": 91 << 20}); st != 422 {
		t.Fatalf("oversized video: %d %v", st, out)
	}
}
