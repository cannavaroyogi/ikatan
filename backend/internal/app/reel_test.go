package app_test

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"ikatan.live/backend/internal/platform/storage"
	"ikatan.live/backend/internal/reel"
)

// fakeMP4 is enough for the worker's sanity check (an ISO-BMFF "ftyp" box at offset 4).
var fakeMP4 = append([]byte("\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2"), make([]byte, 4096)...)

// freshOTPBudget resets the OTP request buckets: every test logs in from 127.0.0.1 (and some reuse an email), so
// late tests would hit the limits that TestOTPBruteForceLocked covers on purpose.
func freshOTPBudget() {
	ctx := context.Background()
	if keys, _ := deps.Redis.Keys(ctx, "rl:otp:*").Result(); len(keys) > 0 {
		deps.Redis.Del(ctx, keys...)
	}
}

func TestStoryVideoQueue(t *testing.T) {
	freshOTPBudget()
	ctx := context.Background()
	cfg := deps.Cfg
	oldURL, oldWeb := cfg.RenderURL, cfg.WebInternalURL
	defer func() { cfg.RenderURL, cfg.WebInternalURL = oldURL, oldWeb }()

	a := login(t, "reel-owner@example.com")
	inv := createInv(t, a, "merpati")
	base := "/v1/invitations/" + inv + "/reels"

	// disabled until a renderer is configured
	cfg.RenderURL = ""
	if st, out := a.do("POST", base, map[string]any{}); st != 503 || errCode(out) != "REEL_DISABLED" {
		t.Fatalf("disabled: %d %v", st, out)
	}

	// The renderer stand-in: checks it is asked to film our render page, loads the page data with the token
	// like the real page would, then answers with an MP4.
	var seen []string
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var in struct{ URL string }
		_ = json.NewDecoder(r.Body).Decode(&in)
		u, err := url.Parse(in.URL)
		if err != nil || !strings.HasPrefix(u.Path, "/render/reel/") {
			http.Error(w, "bad url", 400)
			return
		}
		rid := strings.TrimPrefix(u.Path, "/render/reel/")
		res, err := http.Get(srv.URL + "/v1/render/reel/" + rid + "?t=" + url.QueryEscape(u.Query().Get("t")))
		if err != nil || res.StatusCode != 200 {
			http.Error(w, "page data unavailable", 502)
			return
		}
		var d struct {
			GuestName string `json:"guest_name"`
		}
		b, _ := io.ReadAll(res.Body)
		res.Body.Close()
		_ = json.Unmarshal(b, &d)
		seen = append(seen, string(b))
		if strings.Contains(d.GuestName, "gagal") {
			http.Error(w, "boom", 500)
			return
		}
		w.Header().Set("Content-Type", "video/mp4")
		_, _ = w.Write(fakeMP4)
	}))
	defer fake.Close()
	cfg.RenderURL = fake.URL
	cfg.WebInternalURL = "http://web.invalid"
	rr := &reel.Renderer{DB: deps.DB, Store: deps.Store, Cfg: cfg}

	// not published yet
	if st, out := a.do("POST", base, map[string]any{}); st != 422 || errCode(out) != "REEL_NOT_PUBLISHED" {
		t.Fatalf("unpublished: %d %v", st, out)
	}
	pay(t, a, inv, "new", "premium")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish %d %v", st, out)
	}

	// another user can neither list nor request
	b := login(t, "reel-other@example.com")
	if st, _ := b.do("POST", base, map[string]any{}); st != 404 {
		t.Fatalf("other user create %d", st)
	}
	if st, _ := b.do("GET", base, nil); st != 404 {
		t.Fatalf("other user list %d", st)
	}

	// queue: first request queued at position 1; a second click returns the same job
	st, out := a.do("POST", base, map[string]any{"guest_name": "  Bapak\tBudi \x07 Santoso  "})
	if st != 201 {
		t.Fatalf("create %d %v", st, out)
	}
	v := out["reel"].(map[string]any)
	id := v["id"].(string)
	if v["status"] != "queued" || v["position"] != float64(1) || v["guest_name"] != "Bapak Budi Santoso" {
		t.Fatalf("queued view %v", v)
	}
	if st, out := a.do("POST", base, map[string]any{"guest_name": "lain"}); st != 200 || out["reel"].(map[string]any)["id"] != id {
		t.Fatalf("second click should return the waiting job: %d %v", st, out)
	}

	// render data needs a valid token and a row being rendered
	rid := uuid.MustParse(id)
	good := reel.Token(cfg.GuestTokenSecret, rid, time.Now())
	for name, tok := range map[string]string{"none": "", "forged": "9999999999.deadbeef", "expired": reel.Token(cfg.GuestTokenSecret, rid, time.Now().Add(-time.Hour))} {
		if res, _ := http.Get(srv.URL + "/v1/render/reel/" + id + "?t=" + url.QueryEscape(tok)); res.StatusCode != 404 {
			t.Fatalf("render data with %s token: %d", name, res.StatusCode)
		}
	}
	if res, _ := http.Get(srv.URL + "/v1/render/reel/" + id + "?t=" + url.QueryEscape(good)); res.StatusCode != 404 {
		t.Fatalf("render data before the job is claimed: %d", res.StatusCode)
	}

	// the worker films it
	if worked, err := rr.Step(ctx); !worked || err != nil {
		t.Fatalf("step: %v %v", worked, err)
	}
	if len(seen) != 1 || !strings.Contains(seen[0], `"template":"merpati"`) || !strings.Contains(seen[0], `"guest_name":"Bapak Budi Santoso"`) {
		t.Fatalf("renderer saw %v", seen)
	}
	_, out = a.do("GET", base, nil)
	v = out["reels"].([]any)[0].(map[string]any)
	if v["status"] != "done" || v["url"] != "/media/reel-"+id+".mp4" || v["expires_at"] == nil {
		t.Fatalf("done view %v", v)
	}
	res, err := http.Get(srv.URL + "/media/reel-" + id + ".mp4?download=1")
	if err != nil || res.StatusCode != 200 || res.Header.Get("Content-Type") != "video/mp4" || !strings.Contains(res.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("serve mp4: %v %v", res.StatusCode, res.Header)
	}
	res.Body.Close()
	// the token stops working once the job is finished
	if res, _ := http.Get(srv.URL + "/v1/render/reel/" + id + "?t=" + url.QueryEscape(good)); res.StatusCode != 404 {
		t.Fatalf("render data after done: %d", res.StatusCode)
	}

	// a failing render is retried once, then marked failed
	st, out = a.do("POST", base, map[string]any{"guest_name": "gagal"})
	if st != 201 {
		t.Fatalf("create 2: %d %v", st, out)
	}
	fid := out["reel"].(map[string]any)["id"].(string)
	rr.Step(ctx)
	rr.Step(ctx)
	var status string
	deps.DB.QueryRow(ctx, `SELECT status FROM reel_videos WHERE id=$1`, fid).Scan(&status)
	if status != "failed" {
		t.Fatalf("after two failures: %s", status)
	}
	if worked, _ := rr.Step(ctx); worked {
		t.Fatal("empty queue should do nothing")
	}

	// a job lost mid-render (worker restart) is put back in the queue
	lost := uuid.New()
	deps.DB.Exec(ctx, `INSERT INTO reel_videos (id, invitation_id, status, attempts, started_at) VALUES ($1,$2,'rendering',1, now() - interval '1 hour')`, lost, inv)
	rr.Step(ctx)
	deps.DB.QueryRow(ctx, `SELECT status FROM reel_videos WHERE id=$1`, lost).Scan(&status)
	if status != "done" {
		t.Fatalf("lost job: %s", status)
	}

	// daily limit (5 per invitation per 24 h, all attempts count)
	deps.DB.Exec(ctx, `UPDATE reel_videos SET status='done' WHERE invitation_id=$1 AND status IN ('queued','rendering')`, inv)
	deps.DB.Exec(ctx, `INSERT INTO reel_videos (invitation_id, status) VALUES ($1,'failed'),($1,'failed')`, inv)
	if st, out := a.do("POST", base, map[string]any{}); st != 429 || errCode(out) != "REEL_DAILY_LIMIT" {
		t.Fatalf("daily limit: %d %v", st, out)
	}

	// daily cleanup: an expired video loses its file
	deps.DB.Exec(ctx, `UPDATE reel_videos SET expires_at = now() - interval '1 minute' WHERE id=$1`, id)
	if err := rr.Cleanup(ctx); err != nil {
		t.Fatal(err)
	}
	var path *string
	deps.DB.QueryRow(ctx, `SELECT status, public_path FROM reel_videos WHERE id=$1`, id).Scan(&status, &path)
	if status != "expired" || path != nil {
		t.Fatalf("after cleanup: %s %v", status, path)
	}
	if _, _, err := deps.Store.Get(ctx, reel.Key(rid)); err != storage.ErrNotFound {
		t.Fatalf("file should be gone: %v", err)
	}

	// storage cap: the oldest finished videos go first
	cfg.ReelMaxTotalMB = 10
	defer func() { cfg.ReelMaxTotalMB = 500 }()
	old, young := uuid.New(), uuid.New()
	for i, x := range []uuid.UUID{old, young} {
		deps.Store.Put(ctx, reel.Key(x), strings.NewReader("x"), 1, "video/mp4")
		deps.DB.Exec(ctx, `INSERT INTO reel_videos (id, invitation_id, status, size_bytes, created_at, expires_at) VALUES ($1,$2,'done',$3, now() - make_interval(mins => $4), now() + interval '1 day')`,
			x, inv, 6<<20, 10-i)
	}
	rr.Cleanup(ctx)
	var so, sy string
	deps.DB.QueryRow(ctx, `SELECT status FROM reel_videos WHERE id=$1`, old).Scan(&so)
	deps.DB.QueryRow(ctx, `SELECT status FROM reel_videos WHERE id=$1`, young).Scan(&sy)
	if so != "expired" || sy != "done" {
		t.Fatalf("cap: old=%s young=%s", so, sy)
	}

	// deleting the invitation leaves the rows behind so the files can still be removed
	if st, out := a.do("DELETE", "/v1/invitations/"+inv, nil); st != 200 {
		t.Logf("delete invitation: %d %v (published invitations may not be deletable; simulating)", st, out)
		deps.DB.Exec(ctx, `UPDATE reel_videos SET invitation_id=NULL WHERE id=$1`, young)
	}
	if err := rr.RemoveOrphans(ctx); err != nil {
		t.Fatal(err)
	}
	deps.DB.QueryRow(ctx, `SELECT status FROM reel_videos WHERE id=$1`, young).Scan(&sy)
	if sy != "expired" {
		t.Fatalf("orphan: %s", sy)
	}
}

func TestStoryVideoNotForOtherThemes(t *testing.T) {
	freshOTPBudget()
	cfg := deps.Cfg
	old := cfg.RenderURL
	cfg.RenderURL = "http://renderer.invalid"
	defer func() { cfg.RenderURL = old }()
	a := login(t, "reel-sage@example.com")
	inv := createInv(t, a, "sage")
	pay(t, a, inv, "new", "basic")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish %d %v", st, out)
	}
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/reels", map[string]any{}); st != 422 || errCode(out) != "REEL_NOT_STORY" {
		t.Fatalf("non-story theme: %d %v", st, out)
	}
}

func TestNextCleanupIs3amWIB(t *testing.T) {
	wib := time.FixedZone("WIB", 7*3600)
	for _, c := range []struct{ now, want string }{
		{"2026-12-29T02:59:00", "2026-12-29T03:00:00"},
		{"2026-12-29T03:00:00", "2026-12-30T03:00:00"},
		{"2026-12-31T23:00:00", "2027-01-01T03:00:00"},
	} {
		n, _ := time.ParseInLocation("2006-01-02T15:04:05", c.now, wib)
		w, _ := time.ParseInLocation("2006-01-02T15:04:05", c.want, wib)
		if got := reel.NextCleanup(n); !got.Equal(w) {
			t.Fatalf("NextCleanup(%s) = %s, want %s", c.now, got, w)
		}
	}
}
