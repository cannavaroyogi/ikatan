package app_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	embeddedpostgres "github.com/fergusstrange/embedded-postgres"

	"ikatan.live/backend/internal/app"
	"ikatan.live/backend/internal/jobs"
	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/queue"
)

var (
	srv  *httptest.Server
	deps *app.Deps
)

func TestMain(m *testing.M) {
	dir, _ := os.MkdirTemp("", "ikatan-test")
	cache := filepath.Join(os.Getenv("HOME"), ".cache", "ikatan-embedded-pg")
	pg := embeddedpostgres.NewDatabase(embeddedpostgres.DefaultConfig().Version(embeddedpostgres.V16).Port(55433).
		Database("ikatan").Username("ikatan").Password("ikatan").CachePath(cache).
		RuntimePath(filepath.Join(dir, "rt")).DataPath(filepath.Join(dir, "data")).BinariesPath(filepath.Join(dir, "bin")))
	if err := pg.Start(); err != nil {
		fmt.Println("postgres:", err)
		os.Exit(1)
	}
	mr := miniredis.RunT(&testing.T{})
	srv = httptest.NewUnstartedServer(nil)
	os.Setenv("APP_ENV", "development")
	os.Setenv("PAYMENT_PROVIDER", "mock")
	os.Setenv("DATABASE_URL", "postgres://ikatan:ikatan@127.0.0.1:55433/ikatan?sslmode=disable")
	os.Setenv("REDIS_URL", "redis://"+mr.Addr()+"/0")
	os.Setenv("STORAGE_LOCAL_DIR", filepath.Join(dir, "storage"))
	os.Setenv("APP_BASE_URL", "http://"+srv.Listener.Addr().String())
	os.Setenv("ADMIN_EMAILS", "admin@example.com")
	fake := httptest.NewServer(fakeDoit)
	defer fake.Close()
	os.Setenv("DOIT_BASE_URL", fake.URL)
	os.Setenv("DOIT_SANDBOX_API_KEY", fakeDoitKey)
	os.Setenv("DOIT_SANDBOX_WEBHOOK_SECRET", fakeDoitSecret)
	var err error
	deps, err = app.Setup(context.Background(), true)
	if err != nil {
		fmt.Println("setup:", err)
		pg.Stop()
		os.Exit(1)
	}
	// Most tests pay as ordinary users in mock mode; TestDoitQRIS covers the admin-only default.
	if _, err := deps.DB.Exec(context.Background(), `UPDATE payment_settings SET test_access='open'`); err != nil {
		fmt.Println("setup:", err)
		pg.Stop()
		os.Exit(1)
	}
	srv.Config.Handler = app.Router(deps)
	srv.Start()
	code := m.Run()
	srv.Close()
	pg.Stop()
	os.RemoveAll(dir)
	os.Exit(code)
}

type client struct {
	t  *testing.T
	hc *http.Client
}

func newClient(t *testing.T) *client {
	jar, _ := cookiejar.New(nil)
	return &client{t: t, hc: &http.Client{Jar: jar, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (c *client) csrf() string {
	u, _ := url.Parse(srv.URL)
	for _, ck := range c.hc.Jar.Cookies(u) {
		if ck.Name == "ikatan_csrf" {
			return ck.Value
		}
	}
	return ""
}

func (c *client) do(method, path string, body any, ip ...string) (int, map[string]any) {
	c.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, srv.URL+path, rd)
	req.Header.Set("Content-Type", "application/json")
	if t := c.csrf(); t != "" {
		req.Header.Set("X-CSRF-Token", t)
	}
	if len(ip) > 0 {
		req.RemoteAddr = ip[0]
	}
	resp, err := c.hc.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	var out map[string]any
	_ = json.Unmarshal(raw, &out)
	return resp.StatusCode, out
}

func errCode(m map[string]any) string {
	if e, ok := m["error"].(map[string]any); ok {
		return fmt.Sprint(e["code"])
	}
	return ""
}

func login(t *testing.T, email string) *client {
	freshOTPBudget() // every test logs in from 127.0.0.1; the per-IP OTP limit is covered by its own test
	c := newClient(t)
	c.do("GET", "/v1/auth/me", nil)
	st, out := c.do("POST", "/v1/auth/otp/request", map[string]any{"email": email, "accept_terms": true})
	if st != 200 {
		t.Fatalf("otp request %d %v", st, out)
	}
	st, out = c.do("POST", "/v1/auth/otp/verify", map[string]any{"email": email, "code": out["dev_code"]})
	if st != 200 {
		t.Fatalf("otp verify %d %v", st, out)
	}
	return c
}

func createInv(t *testing.T, c *client, tmpl string) string {
	st, out := c.do("POST", "/v1/invitations", map[string]any{"bride": "Rani", "groom": "Dimas", "template": tmpl})
	if st != 201 {
		t.Fatalf("create %d %v", st, out)
	}
	return out["invitation"].(map[string]any)["id"].(string)
}

func pay(t *testing.T, c *client, inv, typ, pkg string) {
	st, out := c.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": typ, "package": pkg})
	if st != 201 {
		t.Fatalf("order %d %v", st, out)
	}
	oid := out["order"].(map[string]any)["id"].(string)
	st, out = c.do("POST", "/v1/dev/orders/"+oid+"/mark-paid", nil)
	if st != 200 {
		t.Fatalf("mark-paid %d %v", st, out)
	}
	// idempotent second call
	if st, _ = c.do("POST", "/v1/dev/orders/"+oid+"/mark-paid", nil); st != 200 {
		t.Fatalf("mark-paid twice %d", st)
	}
}

func TestCSRFRequired(t *testing.T) {
	c := login(t, "csrf@example.com")
	req, _ := http.NewRequest("POST", srv.URL+"/v1/invitations", strings.NewReader(`{"bride":"a","groom":"b"}`))
	resp, err := c.hc.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 403 {
		t.Fatalf("want 403 without CSRF header, got %d", resp.StatusCode)
	}
}

func TestOTPBruteForceLocked(t *testing.T) {
	c := newClient(t)
	c.do("GET", "/v1/auth/me", nil)
	c.do("POST", "/v1/auth/otp/request", map[string]any{"email": "bf@example.com", "accept_terms": true})
	var last string
	for i := 0; i < 6; i++ {
		_, out := c.do("POST", "/v1/auth/otp/verify", map[string]any{"email": "bf@example.com", "code": "000000"})
		last = errCode(out)
	}
	if last != "OTP_LOCKED" && last != "OTP_EXPIRED" {
		t.Fatalf("expected lock after 5 tries, got %s", last)
	}
	// OTP request rate limit: 3/min per email
	codes := []int{}
	for i := 0; i < 4; i++ {
		st, _ := c.do("POST", "/v1/auth/otp/request", map[string]any{"email": "rl@example.com", "accept_terms": true})
		codes = append(codes, st)
	}
	if codes[3] != 429 {
		t.Fatalf("4th OTP request should be 429, got %v", codes)
	}

	// Site-wide cap: once the global hourly budget is used up, even a fresh
	// email gets 429 (bots rotating IPs and recipients cannot flood SMTP).
	ctx := context.Background()
	key := "rl:otp:all:h"
	deps.Redis.HSet(ctx, key, "t", 0, "ts", time.Now().UnixMilli())
	st, out := c.do("POST", "/v1/auth/otp/request", map[string]any{"email": "fresh-global@example.com", "accept_terms": true})
	deps.Redis.Del(ctx, key)
	if st != 429 || errCode(out) != "RATE_LIMITED" {
		t.Fatalf("global OTP cap: want 429 RATE_LIMITED, got %d %s", st, errCode(out))
	}
	if st, _ := c.do("POST", "/v1/auth/otp/request", map[string]any{"email": "fresh-global@example.com", "accept_terms": true}); st != 200 {
		t.Fatalf("after global budget refills, OTP request should pass, got %d", st)
	}
}

func TestIDORAndPublishRules(t *testing.T) {
	a := login(t, "a@example.com")
	b := login(t, "b@example.com")
	inv := createInv(t, a, "sage")

	for _, p := range []struct{ m, path string }{
		{"GET", "/v1/invitations/" + inv}, {"GET", "/v1/invitations/" + inv + "/draft"},
		{"POST", "/v1/invitations/" + inv + "/publish"}, {"GET", "/v1/invitations/" + inv + "/guests"},
		{"GET", "/v1/invitations/" + inv + "/rsvps"}, {"PUT", "/v1/invitations/" + inv + "/template"},
	} {
		var body any
		if p.m == "PUT" {
			body = map[string]any{"template": "sage"}
		}
		if st, _ := b.do(p.m, p.path, body); st != 404 {
			t.Errorf("IDOR %s %s: want 404 got %d", p.m, p.path, st)
		}
	}

	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 402 {
		t.Fatalf("publish unpaid want 402 got %d %v", st, out)
	}
	// client cannot send a price
	if st, _ := a.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": "new", "package": "basic", "amount_idr": 1}); st != 400 {
		t.Fatalf("amount from client must be rejected, got %d", st)
	}
	pay(t, a, inv, "new", "basic")

	// photo templates (16–24) are classic: selectable on Basic; illustrated (25–30) need Premium
	for _, slug := range []string{"abu", "ivory", "film", "mocha", "botani", "sampanye", "romansa", "biru", "burgundi"} {
		if st, out := a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": slug}); st != 200 || out["requires_premium"] != false {
			t.Fatalf("photo template %s: %d %v", slug, st, out)
		}
	}
	// Basic + premium template -> 403
	a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": "journey"})
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 403 || errCode(out) != "TEMPLATE_REQUIRES_PREMIUM" {
		t.Fatalf("premium gating: %d %v", st, out)
	}
	for _, slug := range []string{"kakao", "dongeng", "mauve", "lavender", "tanah", "hutan", "merpati", "senja", "malam"} {
		if st, out := a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": slug}); st != 200 || out["requires_premium"] != true {
			t.Fatalf("illustrated template %s: %d %v", slug, st, out)
		}
	}
	a.do("PUT", "/v1/invitations/"+inv+"/template", map[string]any{"template": "sage"})
	if _, out := a.do("GET", "/v1/templates", nil); true {
		list, _ := out["templates"].([]any)
		cols := map[string]int{}
		for _, x := range list {
			cols[x.(map[string]any)["collection"].(string)]++
		}
		if len(list) != 35 || cols["klasik"] != 10 || cols["animasi"] != 5 || cols["foto"] != 9 || cols["ilustrasi"] != 6 || cols["cerita"] != 3 || cols["sendiri"] != 2 {
			t.Fatalf("catalog collections: %d %v", len(list), cols)
		}
	}

	// first publish + 3 revisions ok, 4th revision blocked
	for i := 0; i < 4; i++ {
		if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
			t.Fatalf("publish %d: %d %v", i, st, out)
		}
	}
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 409 || errCode(out) != "REVISION_QUOTA_EXCEEDED" {
		t.Fatalf("quota: %d %v", st, out)
	}
	// upgrade costs the difference, then unlimited
	st, out := a.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": "upgrade"})
	if st != 201 || out["order"].(map[string]any)["amount_idr"].(float64) != 50000 {
		t.Fatalf("upgrade order %d %v", st, out)
	}
	pay(t, a, inv, "upgrade", "")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish after upgrade %d %v", st, out)
	}
}

func TestParallelPublishCannotExceedQuota(t *testing.T) {
	a := login(t, "race@example.com")
	inv := createInv(t, a, "blush")
	pay(t, a, inv, "new", "basic")
	if st, _ := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatal("first publish")
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	ok := 0
	for i := 0; i < 12; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			st, _ := a.do("POST", "/v1/invitations/"+inv+"/publish", nil)
			if st == 200 {
				mu.Lock()
				ok++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	if ok != 3 {
		t.Fatalf("parallel revisions succeeded %d times, want exactly 3", ok)
	}
}

func TestValidationAndGuestFlow(t *testing.T) {
	a := login(t, "guestflow@example.com")
	inv := createInv(t, a, "royal")
	_, d := a.do("GET", "/v1/invitations/"+inv+"/draft", nil)
	content := d["content"].(map[string]any)
	ev := content["events"].([]any)[0].(map[string]any)
	ev["maps_url"] = "javascript:alert(1)"
	if st, out := a.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 422 {
		t.Fatalf("bad maps url accepted: %d %v", st, out)
	}
	ev["maps_url"] = "https://maps.app.goo.gl/abc123"
	// built-in default music; arbitrary/external music paths are rejected
	music := content["music"].(map[string]any)
	if music["path"] != "/music/salut-damour.mp3" {
		t.Fatalf("default music = %v", music["path"])
	}
	for _, bad := range []string{"https://evil.example/x.mp3", "/music/../media/x.mp3", "/music/other.mp3"} {
		music["path"] = bad
		if st, _ := a.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 422 {
			t.Fatalf("bad music path %q accepted: %d", bad, st)
		}
	}
	music["path"] = "/music/kanon-d.mp3"
	// photo slots accept only our own processed media paths (demo assets / external URLs rejected)
	for _, k := range []string{"bride_photo", "groom_photo", "couple_photo", "event_bg_photo", "closing_photo"} {
		for _, bad := range []string{"/assets/demo/bride.jpg", "https://evil.example/a.jpg", "/media/../x.jpg"} {
			content[k] = bad
			if st, _ := a.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 422 {
				t.Fatalf("bad %s %q accepted: %d", k, bad, st)
			}
		}
		content[k] = "/media/0b5a4c62-8e3f-4c1e-9a7d-2f6b1c3d4e5f.jpg"
	}
	content["story"] = []any{map[string]any{"date": "2019", "title": "Bertemu", "text": "x", "photo": "javascript:alert(1)"}}
	if st, _ := a.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 422 {
		t.Fatalf("bad story photo accepted: %d", st)
	}
	content["story"] = []any{}
	content["bride"].(map[string]any)["nickname"] = `<script>alert(1)</script>`
	if st, out := a.do("PATCH", "/v1/invitations/"+inv+"/draft", map[string]any{"content": content}); st != 200 {
		t.Fatalf("save draft %d %v", st, out)
	}
	pay(t, a, inv, "new", "basic")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish %d %v", st, out)
	}
	st, out := a.do("POST", "/v1/invitations/"+inv+"/guests", map[string]any{"name": "Budi Santoso & Keluarga", "phone": "0812-3456-7890"})
	if st != 201 {
		t.Fatalf("guest %d %v", st, out)
	}
	g := out["guest"].(map[string]any)
	if g["phone"] != "6281234567890" {
		t.Fatalf("phone normalisation: %v", g["phone"])
	}
	link, _ := url.Parse(g["link"].(string))
	pub := "/v1/public/invitations/" + strings.TrimPrefix(link.Path, "/i/") + "?" + link.RawQuery
	guestC := newClient(t)
	st, out = guestC.do("GET", pub, nil)
	if st != 200 || out["guest"].(map[string]any)["name"] != "Budi Santoso & Keluarga" {
		t.Fatalf("public with token %d %v", st, out)
	}
	slug := strings.TrimPrefix(link.Path, "/i/")
	st, out = guestC.do("POST", "/v1/public/"+slug+"/rsvp?"+link.RawQuery, map[string]any{"attending": true, "pax": 2})
	if st != 200 {
		t.Fatalf("rsvp %d %v", st, out)
	}
	guestC.do("POST", "/v1/public/"+slug+"/rsvp?"+link.RawQuery, map[string]any{"attending": true, "pax": 3})
	_, out = a.do("GET", "/v1/invitations/"+inv+"/rsvps", nil)
	if s := out["summary"].(map[string]any); s["total"].(float64) != 1 || s["pax"].(float64) != 3 {
		t.Fatalf("rsvp upsert per guest: %v", s)
	}
	// rate limit on wishes: 5/min/IP
	codes := []int{}
	for i := 0; i < 6; i++ {
		st, _ := guestC.do("POST", "/v1/public/"+slug+"/wishes", map[string]any{"name": "Sinta", "message": "Selamat ya, dasar goblok"})
		codes = append(codes, st)
	}
	if codes[0] != 201 || codes[5] != 429 {
		t.Fatalf("wish rate limit %v", codes)
	}
	_, out = guestC.do("GET", "/v1/public/invitations/"+slug, nil)
	w0 := out["wishes"].([]any)[0].(map[string]any)
	if strings.Contains(w0["message"].(string), "goblok") {
		t.Fatalf("profanity not filtered: %v", w0["message"])
	}
	// private invitation requires premium
	if st, out := a.do("PATCH", "/v1/invitations/"+inv+"/settings", map[string]any{"is_private": true}); st != 403 {
		t.Fatalf("private on basic %d %v", st, out)
	}
}

func TestUploadRejectsDisguisedFile(t *testing.T) {
	a := login(t, "upload@example.com")
	inv := createInv(t, a, "sage")
	payload := []byte("<html><script>alert(1)</script></html>")
	st, out := a.do("POST", "/v1/invitations/"+inv+"/uploads", map[string]any{"kind": "photo", "content_type": "image/jpeg", "size": len(payload)})
	if st != 201 {
		t.Fatalf("presign %d %v", st, out)
	}
	up := out["upload"].(map[string]any)
	mid := out["media_id"].(string)
	req, _ := http.NewRequest("PUT", up["url"].(string), bytes.NewReader(payload))
	req.Header.Set("Content-Type", "image/svg+xml") // locked content type must match
	resp, _ := http.DefaultClient.Do(req)
	resp.Body.Close()
	if resp.StatusCode != 403 {
		t.Fatalf("content-type mismatch should be denied, got %d", resp.StatusCode)
	}
	req, _ = http.NewRequest("PUT", up["url"].(string), bytes.NewReader(payload))
	req.Header.Set("Content-Type", "image/jpeg")
	resp, _ = http.DefaultClient.Do(req)
	resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("upload put %d", resp.StatusCode)
	}
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/uploads/"+mid+"/complete", nil); st != 202 {
		t.Fatalf("complete %d %v", st, out)
	}
	w := &jobs.Worker{DB: deps.DB, Store: deps.Store, Queue: queue.New(deps.Redis), Mail: deps.Mail}
	for {
		j, raw, err := w.Queue.Next(context.Background(), 200*time.Millisecond)
		if err != nil || j == nil {
			break
		}
		_ = w.Handle(context.Background(), j)
		_ = w.Queue.Ack(context.Background(), raw)
	}
	_, out = a.do("GET", "/v1/invitations/"+inv+"/media", nil)
	m := out["media"].([]any)[0].(map[string]any)
	if m["status"] != "rejected" {
		t.Fatalf("disguised HTML must be rejected: %v", m)
	}
}

func TestAdminHiddenFromUsers(t *testing.T) {
	u := login(t, "user@example.com")
	if st, _ := u.do("GET", "/v1/admin/orders", nil); st != 404 {
		t.Fatalf("non-admin should get 404, got %d", st)
	}
	ad := login(t, "admin@example.com")
	if st, _ := ad.do("GET", "/v1/admin/orders", nil); st != 200 {
		t.Fatalf("admin orders %d", st)
	}
	// admin moves a theme to another collection; the public catalogue follows
	collectionOf := func(slug string) string {
		_, out := u.do("GET", "/v1/templates", nil)
		for _, x := range out["templates"].([]any) {
			if m := x.(map[string]any); m["slug"] == slug {
				return m["collection"].(string)
			}
		}
		return ""
	}
	if c := collectionOf("dimensi"); c != "animasi" {
		t.Fatalf("dimensi should start in animasi, got %q", c)
	}
	if st, _ := u.do("PATCH", "/v1/admin/templates/11", map[string]any{"collection": "foto"}); st != 404 {
		t.Fatalf("non-admin patch template: want 404, got %d", st)
	}
	if st, out := ad.do("PATCH", "/v1/admin/templates/11", map[string]any{"collection": "lainnya"}); st != 422 {
		t.Fatalf("bad collection: want 422, got %d %v", st, out)
	}
	if st, out := ad.do("PATCH", "/v1/admin/templates/11", map[string]any{"collection": "foto"}); st != 200 {
		t.Fatalf("patch collection %d %v", st, out)
	}
	if c := collectionOf("dimensi"); c != "foto" {
		t.Fatalf("catalogue should show foto, got %q", c)
	}
	ad.do("PATCH", "/v1/admin/templates/11", map[string]any{"collection": "animasi"})
	if c := collectionOf("dimensi"); c != "animasi" {
		t.Fatalf("revert failed, got %q", c)
	}
}

func TestProductionRejectsMock(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("PAYMENT_PROVIDER", "mock")
	t.Setenv("COOKIE_SECURE", "true")
	t.Setenv("GUEST_TOKEN_SECRET", strings.Repeat("x", 40))
	if _, err := config.Load(); err == nil {
		t.Fatal("production + mock must fail to start")
	}
}
