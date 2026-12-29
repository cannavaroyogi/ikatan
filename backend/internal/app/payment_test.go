package app_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"ikatan.live/backend/internal/payment"
)

const (
	fakeDoitKey    = "pb_test_fakekey"
	fakeDoitSecret = "whsec_fake_secret"
)

// fakeDoit is a tiny stand-in for https://pay.doit.id (QRIS subset).
var fakeDoit = &doitFake{pays: map[string]map[string]any{}, idem: map[string]string{}}

type doitFake struct {
	mu    sync.Mutex
	n     int
	pays  map[string]map[string]any
	idem  map[string]string
	regen int
}

func (f *doitFake) set(id, k string, v any) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.pays[id][k] = v
}

func (f *doitFake) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if r.Header.Get("Authorization") != "Bearer "+fakeDoitKey {
		w.WriteHeader(401)
		w.Write([]byte(`{"error":{"code":"invalid_api_key","message":"bad key"}}`))
		return
	}
	if r.Method == "POST" && r.Header.Get("Idempotency-Key") == "" {
		w.WriteHeader(400)
		w.Write([]byte(`{"error":{"code":"missing_idempotency_key"}}`))
		return
	}
	out := func(v any) { w.Header().Set("Content-Type", "application/json"); json.NewEncoder(w).Encode(v) }
	parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/") // v1 payments {id} {action}
	switch {
	case r.Method == "POST" && len(parts) == 2:
		if id, ok := f.idem[r.Header.Get("Idempotency-Key")]; ok {
			out(f.pays[id])
			return
		}
		var in map[string]any
		json.NewDecoder(r.Body).Decode(&in)
		if in["rail"] != "qris" {
			w.WriteHeader(400)
			return
		}
		f.n++
		id := fmt.Sprintf("pay_%d", f.n)
		p := map[string]any{"id": id, "status": "pending", "amount": in["amount"], "rail": "qris", "reference": in["reference"],
			"qr_content": "00020101021226" + id, "hosted_url": "https://pay.doit.id/p/" + id, "expires_at": time.Now().Add(time.Hour).UTC().Format(time.RFC3339)}
		f.pays[id], f.idem[r.Header.Get("Idempotency-Key")] = p, id
		w.WriteHeader(201)
		out(p)
	case r.Method == "GET" && len(parts) == 2:
		out(map[string]any{"data": []any{}})
	case r.Method == "GET" && len(parts) == 3:
		if p, ok := f.pays[parts[2]]; ok {
			out(p)
			return
		}
		w.WriteHeader(404)
	case r.Method == "POST" && len(parts) == 4 && parts[3] == "regenerate-qr":
		p := f.pays[parts[2]]
		f.regen++
		p["qr_content"], p["rail"] = fmt.Sprintf("00020101021226%s-r%d", parts[2], f.regen), "qris"
		out(p)
	case r.Method == "POST" && len(parts) == 4 && parts[3] == "cancel":
		if p := f.pays[parts[2]]; p != nil && p["status"] == "pending" {
			p["status"] = "expired"
		}
		out(f.pays[parts[2]])
	default:
		w.WriteHeader(404)
	}
}

func postWebhook(t *testing.T, body map[string]any, sig func([]byte) string) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(body)
	req, _ := http.NewRequest("POST", srv.URL+"/v1/webhooks/payment/doit", bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	if sig != nil {
		req.Header.Set("PayBridge-Signature", sig(b))
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	var out map[string]any
	json.Unmarshal(raw, &out)
	return resp.StatusCode, out
}

func signed(b []byte) string { return payment.SignDoit(fakeDoitSecret, time.Now().Unix(), b) }

func TestDoitQRIS(t *testing.T) {
	admin := login(t, "admin@example.com")
	user := login(t, "qris@example.com")
	t.Cleanup(func() {
		admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"mode": "mock"})
		admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"test_access": "open"})
	})

	// Test modes are admin-only by default: an ordinary user gets neither a simulated nor a sandbox payment.
	if st, out := admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"test_access": "admins"}); st != 200 || out["test_access"] != "admins" {
		t.Fatalf("enable admin-only %d %v", st, out)
	}
	if st, _ := user.do("PUT", "/v1/admin/payments/settings", map[string]any{"test_access": "open"}); st != 404 {
		t.Fatalf("non-admin toggle: want 404, got %d", st)
	}
	gated := createInv(t, user, "sage")
	if st, out := user.do("POST", "/v1/invitations/"+gated+"/orders", map[string]any{"type": "new", "package": "basic"}); st != 503 || errCode(out) != "PAYMENT_TESTING" {
		t.Fatalf("mock mode, non-admin order: want 503 PAYMENT_TESTING, got %d %v", st, out)
	}
	if _, out := user.do("GET", "/v1/auth/me", nil); out["mock_payment"] != false || out["payment_mode"] != "testing" {
		t.Fatalf("me while admin-only %v", out)
	}
	adminInv := createInv(t, admin, "sage")
	st, out := admin.do("POST", "/v1/invitations/"+adminInv+"/orders", map[string]any{"type": "new", "package": "basic"})
	if st != 201 {
		t.Fatalf("admin may still test: %d %v", st, out)
	}
	if st, _ := admin.do("POST", "/v1/dev/orders/"+out["order"].(map[string]any)["id"].(string)+"/mark-paid", nil); st != 200 {
		t.Fatalf("admin simulated pay: %d", st)
	}
	admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"test_access": "open"})
	// a pending mock order can't be "paid" once the site has left mock mode
	st, out = user.do("POST", "/v1/invitations/"+gated+"/orders", map[string]any{"type": "new", "package": "basic"})
	if st != 201 {
		t.Fatalf("mock order %d %v", st, out)
	}
	mockOID := out["order"].(map[string]any)["id"].(string)

	// environment is admin-controlled
	if st, _ := user.do("PUT", "/v1/admin/payments/settings", map[string]any{"mode": "sandbox"}); st != 404 {
		t.Fatalf("non-admin set mode: want 404, got %d", st)
	}
	if st, out := admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"mode": "production"}); st != 409 {
		t.Fatalf("production without keys: want 409, got %d %v", st, out)
	}
	st, out = admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"mode": "sandbox"})
	if st != 200 || out["mode"] != "sandbox" || out["sandbox"].(map[string]any)["available"] != true || !strings.HasSuffix(out["webhook_url"].(string), "/v1/webhooks/payment/doit") {
		t.Fatalf("set sandbox %d %v", st, out)
	}
	if _, out = admin.do("POST", "/v1/admin/payments/test", map[string]any{"env": "sandbox"}); out["ok"] != true {
		t.Fatalf("key test %v", out)
	}
	if _, out = user.do("GET", "/v1/auth/me", nil); out["mock_payment"] != false || out["payment_mode"] != "sandbox" {
		t.Fatalf("me %v", out)
	}
	if st, _ := user.do("POST", "/v1/dev/orders/"+mockOID+"/mark-paid", nil); st != 404 { // (also already superseded)
		t.Fatalf("mock mark-paid outside mock mode: want 404, got %d", st)
	}

	inv := createInv(t, user, "sage")
	st, out = user.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": "new", "package": "basic"})
	if st != 201 {
		t.Fatalf("create order %d %v", st, out)
	}
	order := out["order"].(map[string]any)
	oid := order["id"].(string)
	ins := order["instructions"].(map[string]any)
	if order["gateway"] != "doit_sandbox" || ins["mode"] != "qris" || ins["environment"] != "sandbox" || !strings.HasPrefix(ins["hosted_url"].(string), "https://pay.doit.id/p/") {
		t.Fatalf("order %v", order)
	}
	pid := ins["payment_id"].(string)
	if fakeDoit.pays[pid]["amount"] != float64(25000) || fakeDoit.pays[pid]["reference"] != "IKT-"+oid {
		t.Fatalf("doit payment %v", fakeDoit.pays[pid])
	}
	// the dev simulator must not touch real gateway orders
	if st, _ := user.do("POST", "/v1/dev/orders/"+oid+"/mark-paid", nil); st != 404 {
		t.Fatalf("mock mark-paid on doit order: want 404, got %d", st)
	}

	// QR shown, and regenerated once the dynamic QR lapses
	_, out = user.do("GET", "/v1/invitations/"+inv+"/orders/"+oid+"/qris", nil)
	if out["status"] != "pending" || !strings.HasPrefix(fmt.Sprint(out["qr_png"]), "data:image/png;base64,") {
		t.Fatalf("qris %v", out)
	}
	fakeDoit.set(pid, "qr_content", nil)
	_, out = user.do("GET", "/v1/invitations/"+inv+"/orders/"+oid+"/qris", nil)
	if out["qr_png"] == nil || fakeDoit.regen != 1 {
		t.Fatalf("regenerate %v regen=%d", out, fakeDoit.regen)
	}
	other := login(t, "intruder@example.com")
	if st, _ := other.do("GET", "/v1/invitations/"+inv+"/orders/"+oid+"/qris", nil); st != 404 {
		t.Fatalf("other user qris: want 404, got %d", st)
	}

	paid := map[string]any{"id": "evt_1", "type": "payment.paid", "data": map[string]any{"id": pid, "status": "paid", "amount": 25000}}
	// bad / missing signature rejected
	if st, _ := postWebhook(t, paid, func([]byte) string { return "t=1,v1=deadbeef" }); st != 401 {
		t.Fatalf("bad signature: want 401, got %d", st)
	}
	if st, _ := postWebhook(t, map[string]any{"id": "evt_t0", "type": "webhook.test"}, nil); st != 401 {
		t.Fatalf("unsigned test with secret installed: want 401, got %d", st)
	}
	// signed, but doit.id still says pending -> not applied
	if st, _ := postWebhook(t, paid, signed); st != 200 {
		t.Fatalf("signed webhook %d", st)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv+"/orders", nil); out["orders"].([]any)[0].(map[string]any)["status"] != "pending" {
		t.Fatalf("forged paid event must be re-checked: %v", out)
	}
	fakeDoit.set(pid, "status", "paid")
	for i := 0; i < 2; i++ { // delivered twice: both 2xx, applied once
		if st, _ := postWebhook(t, paid, signed); st != 200 {
			t.Fatalf("paid webhook #%d %d", i, st)
		}
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv, nil); out["invitation"].(map[string]any)["paid_at"] == nil {
		t.Fatalf("invitation not paid %v", out)
	}
	if st, _ := postWebhook(t, map[string]any{"id": "evt_t1", "type": "webhook.test"}, signed); st != 200 {
		t.Fatalf("signed test %d", st)
	}

	// upgrade paid without webhook: the QR poll picks it up
	st, out = user.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": "upgrade", "package": "premium"})
	if st != 201 {
		t.Fatalf("upgrade order %d %v", st, out)
	}
	up := out["order"].(map[string]any)
	fakeDoit.set(up["instructions"].(map[string]any)["payment_id"].(string), "status", "paid")
	if _, out = user.do("GET", "/v1/invitations/"+inv+"/orders/"+up["id"].(string)+"/qris", nil); out["status"] != "paid" {
		t.Fatalf("poll paid %v", out)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv, nil); out["invitation"].(map[string]any)["package"] != "premium" {
		t.Fatalf("not upgraded %v", out["invitation"])
	}

	// A paid event is applied only if doit.id's own record matches the order exactly.
	inv2 := createInv(t, user, "sage")
	st, out = user.do("POST", "/v1/invitations/"+inv2+"/orders", map[string]any{"type": "new", "package": "basic"})
	if st != 201 {
		t.Fatalf("order 2 %d %v", st, out)
	}
	o2 := out["order"].(map[string]any)
	pid2 := o2["instructions"].(map[string]any)["payment_id"].(string)
	ev2 := map[string]any{"id": "evt_2", "type": "payment.paid", "data": map[string]any{"id": pid2, "status": "paid", "amount": 25000}}
	pending := func(what string) {
		t.Helper()
		if _, out := user.do("GET", "/v1/invitations/"+inv2+"/orders", nil); out["orders"].([]any)[0].(map[string]any)["status"] != "pending" {
			t.Fatalf("%s must not mark paid: %v", what, out)
		}
	}
	fakeDoit.set(pid2, "status", "paid")
	fakeDoit.set(pid2, "amount", 1000)
	postWebhook(t, ev2, signed)
	pending("underpaid payment (webhook)")
	if _, out = user.do("GET", "/v1/invitations/"+inv2+"/orders/"+o2["id"].(string)+"/qris", nil); out["status"] != "pending" || out["message"] == nil {
		t.Fatalf("underpaid payment (poll) %v", out)
	}
	pending("underpaid payment (poll)")
	fakeDoit.set(pid2, "amount", 25000)
	fakeDoit.set(pid2, "reference", "IKT-someone-else")
	postWebhook(t, ev2, signed)
	pending("payment with another order's reference")
	fakeDoit.set(pid2, "reference", "IKT-"+o2["id"].(string))
	if st, _ := postWebhook(t, ev2, signed); st != 200 {
		t.Fatalf("valid paid %d", st)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv2+"/orders", nil); out["orders"].([]any)[0].(map[string]any)["status"] != "paid" {
		t.Fatalf("matching payment should be applied %v", out)
	}

	// "approval": an ordinary user may pay in sandbox, but the invitation waits for an admin.
	if st, out := admin.do("PUT", "/v1/admin/payments/settings", map[string]any{"test_access": "approval"}); st != 200 || out["test_access"] != "approval" {
		t.Fatalf("set approval %d %v", st, out)
	}
	if _, out = user.do("GET", "/v1/auth/me", nil); out["payment_mode"] != "sandbox" || out["payment_approval"] != true {
		t.Fatalf("me under approval %v", out)
	}
	reviewPaid := func(inv string) (string, map[string]any) {
		t.Helper()
		st, out := user.do("POST", "/v1/invitations/"+inv+"/orders", map[string]any{"type": "new", "package": "basic"})
		if st != 201 || out["order"].(map[string]any)["needs_approval"] != true {
			t.Fatalf("approval order %d %v", st, out)
		}
		o := out["order"].(map[string]any)
		pid := o["instructions"].(map[string]any)["payment_id"].(string)
		fakeDoit.set(pid, "status", "paid")
		ev := map[string]any{"id": "evt_" + pid, "type": "payment.paid", "data": map[string]any{"id": pid}}
		for i := 0; i < 2; i++ {
			if st, _ := postWebhook(t, ev, signed); st != 200 {
				t.Fatalf("approval webhook %d", st)
			}
		}
		return o["id"].(string), ev
	}
	status := func(c *client, inv string) string {
		t.Helper()
		_, out := c.do("GET", "/v1/invitations/"+inv+"/orders", nil)
		return out["orders"].([]any)[0].(map[string]any)["status"].(string)
	}
	// this test creates more orders than the per-user limit (5/min) allows; start a fresh window
	if keys, _ := deps.Redis.Keys(context.Background(), "rl:order:*").Result(); len(keys) > 0 {
		deps.Redis.Del(context.Background(), keys...)
	}
	inv3 := createInv(t, user, "sage")
	oid3, _ := reviewPaid(inv3)
	if status(user, inv3) != "review" {
		t.Fatalf("paid test order should wait in review")
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv3, nil); out["invitation"].(map[string]any)["paid_at"] != nil {
		t.Fatalf("invitation must not be paid before approval")
	}
	if st, out := user.do("POST", "/v1/invitations/"+inv3+"/orders", map[string]any{"type": "new", "package": "premium"}); st != 409 || errCode(out) != "ORDER_IN_REVIEW" {
		t.Fatalf("second order while in review: want 409 ORDER_IN_REVIEW, got %d %v", st, out)
	}
	if _, out = admin.do("GET", "/v1/admin/stats", nil); out["attention"].(map[string]any)["in_review"] != float64(1) {
		t.Fatalf("attention in_review %v", out["attention"])
	}
	if st, _ := user.do("POST", "/v1/admin/payments/orders/"+oid3+"/approve", nil); st != 404 {
		t.Fatalf("non-admin approve: want 404, got %d", st)
	}
	if st, out := admin.do("POST", "/v1/admin/payments/orders/"+oid3+"/approve", nil); st != 200 || out["order"].(map[string]any)["status"] != "paid" {
		t.Fatalf("approve %d %v", st, out)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv3, nil); out["invitation"].(map[string]any)["paid_at"] == nil {
		t.Fatalf("approved invitation should be paid")
	}
	if st, _ := admin.do("POST", "/v1/admin/payments/orders/"+oid3+"/approve", nil); st != 409 {
		t.Fatalf("approve twice: want 409, got %d", st)
	}
	inv4 := createInv(t, user, "sage")
	oid4, ev4 := reviewPaid(inv4)
	if st, out := admin.do("POST", "/v1/admin/payments/orders/"+oid4+"/reject", nil); st != 200 || out["order"].(map[string]any)["status"] != "rejected" {
		t.Fatalf("reject %d %v", st, out)
	}
	postWebhook(t, ev4, signed) // a repeated delivery must not revive a rejected order
	if status(user, inv4) != "rejected" {
		t.Fatalf("rejected order revived")
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv4, nil); out["invitation"].(map[string]any)["paid_at"] != nil {
		t.Fatalf("rejected order must not pay the invitation")
	}
	st, out = user.do("POST", "/v1/invitations/"+inv4+"/orders", map[string]any{"type": "new", "package": "basic"})
	if st != 201 {
		t.Fatalf("after rejection the user may try again, got %d", st)
	}

	// payment.expired: the QR ran out (or was cancelled) -> the pending order is cancelled, nothing else changes.
	pid5 := out["order"].(map[string]any)["instructions"].(map[string]any)["payment_id"].(string)
	ev5 := map[string]any{"id": "evt_exp5", "type": "payment.expired", "data": map[string]any{"id": pid5, "status": "expired"}}
	if st, _ := postWebhook(t, ev5, func([]byte) string { return "t=1,v1=00" }); st != 401 {
		t.Fatalf("forged expired: want 401, got %d", st)
	}
	if status(user, inv4) != "pending" {
		t.Fatalf("forged expired must not cancel")
	}
	if st, _ := postWebhook(t, ev5, signed); st != 200 || status(user, inv4) != "cancelled" {
		t.Fatalf("expired: want 200 + cancelled, got %d %s", st, status(user, inv4))
	}
	if st, _ := postWebhook(t, ev5, signed); st != 200 || status(user, inv4) != "cancelled" {
		t.Fatalf("repeated expired must be a harmless 2xx, got %d", st)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv4, nil); out["invitation"].(map[string]any)["paid_at"] != nil {
		t.Fatalf("expired order must not pay the invitation")
	}
	// an expired event for an order that is already paid changes nothing
	if st, _ := postWebhook(t, map[string]any{"id": "evt_exp2", "type": "payment.expired", "data": map[string]any{"id": pid2}}, signed); st != 200 {
		t.Fatalf("expired for paid order %d", st)
	}
	if _, out = user.do("GET", "/v1/invitations/"+inv2+"/orders", nil); out["orders"].([]any)[0].(map[string]any)["status"] != "paid" {
		t.Fatalf("expired must not touch a paid order %v", out)
	}

	// admin sees deliveries
	_, out = admin.do("GET", "/v1/admin/payments/events", nil)
	evs := out["events"].([]any)
	seen := map[string]bool{}
	for _, e := range evs {
		m := e.(map[string]any)
		seen[fmt.Sprint(m["type"], "/", m["signature_ok"])] = true
	}
	if !seen["payment.paid/true"] || !seen["payment.paid/false"] || !seen["webhook.test/true"] {
		t.Fatalf("events %v", seen)
	}
	// sandbox money is not revenue
	_, out = admin.do("GET", "/v1/admin/stats", nil)
	for _, c := range out["channels"].([]any) {
		if c.(map[string]any)["key"] == "sandbox" {
			t.Fatalf("sandbox in revenue channels")
		}
	}
}
