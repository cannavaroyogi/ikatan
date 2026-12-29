package app_test

import (
	"context"
	"strings"
	"testing"
)

func formBody(code string) map[string]any {
	return map[string]any{
		"email": "Buyer@Example.com", "whatsapp": "0812-3456-7890",
		"groom":      map[string]any{"full_name": "Dimas Pratama", "nickname": "Dimas", "father": "Bapak H. Ahmad", "mother": "Ibu Siti"},
		"bride":      map[string]any{"full_name": "Rani Lestari", "nickname": "Rani", "father": "Bapak Budi", "mother": ""},
		"wali":       "Bapak Budi",
		"akad":       map[string]any{"date": "2027-03-14", "start": "08:00", "end": "10:00", "timezone": "WIB", "venue": "Masjid Al-Ikhlas", "address": "Jl. Melati 1, Bandung"},
		"resepsi":    map[string]any{"date": "2027-03-14", "start": "11:00", "timezone": "WIB", "venue": "Gedung Sate"},
		"photos_url": "https://drive.google.com/drive/folders/abc", "bride_style": "hijab", "notes": "Tolong pakai foto nomor 3 untuk sampul",
		"agree": true, "code": code,
	}
}

func clearFormRateLimit(t *testing.T) {
	ctx := context.Background()
	keys, _ := deps.Redis.Keys(ctx, "rl:form:*").Result()
	if len(keys) > 0 {
		deps.Redis.Del(ctx, keys...)
	}
}

func TestShopeeOrderForm(t *testing.T) {
	admin := login(t, "admin@example.com")
	user := login(t, "notadmin@example.com")
	anon := newClient(t)
	clearFormRateLimit(t)

	if st, _ := user.do("POST", "/v1/admin/forms", map[string]any{"template": "jawa", "package": "basic"}); st != 404 {
		t.Fatalf("non-admin create form: want 404, got %d", st)
	}
	if st, out := admin.do("POST", "/v1/admin/forms", map[string]any{"template": "kakao", "package": "basic"}); st != 422 {
		t.Fatalf("premium theme on basic: want 422, got %d %v", st, out)
	}
	st, out := admin.do("POST", "/v1/admin/forms", map[string]any{"template": "jawa", "package": "basic", "channel_ref": "SHP-001"})
	if st != 201 {
		t.Fatalf("create form %d %v", st, out)
	}
	f := out["form"].(map[string]any)
	token, code, formID := f["token"].(string), f["activation_code"].(string), f["id"].(string)

	st, out = anon.do("GET", "/v1/forms/"+token, nil)
	if st != 200 || out["form"].(map[string]any)["template"].(map[string]any)["slug"] != "jawa" {
		t.Fatalf("public get %d %v", st, out)
	}
	if st, _ = anon.do("GET", "/v1/forms/nope", nil); st != 404 {
		t.Fatalf("unknown token: want 404, got %d", st)
	}
	// missing code → field error, no attempt burnt
	if st, out = anon.do("POST", "/v1/forms/"+token+"/submit", formBody("")); st != 422 || !strings.Contains(out["error"].(map[string]any)["fields"].(map[string]any)["code"].(string), "kode") {
		t.Fatalf("missing code %d %v", st, out)
	}
	if st, out = anon.do("POST", "/v1/forms/"+token+"/submit", formBody("AAAA-AAAA")); st != 422 {
		t.Fatalf("wrong code %d %v", st, out)
	}
	// code is forgiving: lower case, no dash
	if st, out = anon.do("POST", "/v1/forms/"+token+"/submit", formBody(strings.ToLower(strings.ReplaceAll(code, "-", "")))); st != 200 {
		t.Fatalf("submit %d %v", st, out)
	}
	if st, out = anon.do("POST", "/v1/forms/"+token+"/submit", formBody(code)); errCode(out) != "FORM_SUBMITTED" {
		t.Fatalf("resubmit %d %v", st, out)
	}

	st, out = admin.do("GET", "/v1/admin/forms/"+formID, nil)
	f = out["form"].(map[string]any)
	if st != 200 || f["status"] != "submitted" || f["customer_email"] != "buyer@example.com" || f["submission"] == nil || f["couple"] != "Rani & Dimas" {
		t.Fatalf("admin detail %d %v", st, out)
	}
	invID := f["invitation_id"].(string)

	// buyer logs in with the email from the form and finds a paid draft
	buyer := login(t, "buyer@example.com")
	st, out = buyer.do("GET", "/v1/invitations/"+invID, nil)
	inv := out["invitation"].(map[string]any)
	if st != 200 || inv["paid_at"] == nil || inv["package"] != "basic" || inv["template"] != "jawa" || inv["status"] != "draft" {
		t.Fatalf("buyer invitation %d %v", st, out)
	}
	if _, ok := out["admin_view"]; ok {
		t.Fatal("owner must not get admin_view")
	}
	_, out = buyer.do("GET", "/v1/invitations/"+invID+"/draft", nil)
	c := out["content"].(map[string]any)
	if c["bride"].(map[string]any)["parents"] != "Putri dari Bapak Budi" || c["groom"].(map[string]any)["full_name"] != "Dimas Pratama" ||
		len(c["events"].([]any)) != 2 || c["bride_style"] != "hijab" {
		t.Fatalf("draft content %v", c)
	}

	// admin can open and edit it on the buyer's behalf
	st, out = admin.do("GET", "/v1/invitations/"+invID, nil)
	if st != 200 || out["admin_view"].(map[string]any)["owner_email"] != "buyer@example.com" {
		t.Fatalf("admin view %d %v", st, out)
	}
	c["quote"] = "Diedit admin"
	if st, out = admin.do("PATCH", "/v1/invitations/"+invID+"/draft", map[string]any{"content": c}); st != 200 {
		t.Fatalf("admin save draft %d %v", st, out)
	}
	_, out = buyer.do("GET", "/v1/invitations/"+invID+"/draft", nil)
	if out["content"].(map[string]any)["quote"] != "Diedit admin" {
		t.Fatal("admin edit not visible to buyer")
	}
	var acts int
	deps.DB.QueryRow(context.Background(), `SELECT count(*) FROM audit_logs WHERE action='admin.act_as' AND target=$1`, "invitation:"+invID).Scan(&acts)
	if acts == 0 {
		t.Fatal("admin edit not audit-logged")
	}
	// ...but not invitations that did not come from a form
	other := createInv(t, user, "sage")
	if st, _ = admin.do("GET", "/v1/invitations/"+other, nil); st != 404 {
		t.Fatalf("admin on ordinary invitation: want 404, got %d", st)
	}
	// the Shopee payment shows in orders
	_, out = admin.do("GET", "/v1/admin/orders", nil)
	found := false
	for _, o := range out["orders"].([]any) {
		if m := o.(map[string]any); m["gateway"] == "shopee" && m["status"] == "paid" && m["amount_idr"] == float64(25000) {
			found = true
		}
	}
	if !found {
		t.Fatalf("shopee order missing: %v", out)
	}

	// lock after too many wrong codes; a new code unlocks
	_, out = admin.do("POST", "/v1/admin/forms", map[string]any{"template": "kakao", "package": "premium"})
	f2 := out["form"].(map[string]any)
	token2, id2 := f2["token"].(string), f2["id"].(string)
	deps.DB.Exec(context.Background(), `UPDATE order_forms SET failed_attempts=9 WHERE id=$1`, id2)
	if _, out = anon.do("POST", "/v1/forms/"+token2+"/submit", formBody("BBBB-BBBB")); errCode(out) != "FORM_LOCKED" {
		t.Fatalf("want FORM_LOCKED, got %v", out)
	}
	_, out = admin.do("POST", "/v1/admin/forms/"+id2+"/new-code", nil)
	if out["form"].(map[string]any)["locked"] != false || out["form"].(map[string]any)["activation_code"] == f2["activation_code"] {
		t.Fatalf("new code %v", out)
	}
	if st, _ = admin.do("POST", "/v1/admin/forms/"+id2+"/cancel", nil); st != 200 {
		t.Fatalf("cancel %d", st)
	}
	clearFormRateLimit(t)
	if _, out = anon.do("POST", "/v1/forms/"+token2+"/submit", formBody("x")); errCode(out) != "FORM_CLOSED" {
		t.Fatalf("cancelled form: want FORM_CLOSED, got %v", out)
	}
	if st, _ = admin.do("POST", "/v1/admin/forms/"+formID+"/cancel", nil); st != 409 {
		t.Fatalf("cancel submitted form: want 409, got %d", st)
	}

	// admin overview reflects the Shopee sale and forms
	if st, _ = user.do("GET", "/v1/admin/stats", nil); st != 404 {
		t.Fatalf("non-admin stats: want 404, got %d", st)
	}
	st, out = admin.do("GET", "/v1/admin/stats", nil)
	if st != 200 {
		t.Fatalf("stats %d %v", st, out)
	}
	if d := out["daily"].([]any); len(d) != 30 {
		t.Fatalf("want 30 daily buckets, got %d", len(d))
	}
	shopee := false
	for _, c := range out["channels"].([]any) {
		if m := c.(map[string]any); m["key"] == "shopee" && m["revenue"].(float64) >= 25000 {
			shopee = true
		}
	}
	fm := out["forms"].(map[string]any)
	if !shopee || fm["submitted"].(float64) < 1 || fm["cancelled"].(float64) < 1 || out["revenue"].(map[string]any)["last_30"].(float64) < 25000 {
		t.Fatalf("stats content %v", out)
	}
}
