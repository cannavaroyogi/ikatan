package app_test

import (
	"net/url"
	"strings"
	"testing"
)

func TestChangeSlugKeepsOldLinks(t *testing.T) {
	freshOTPBudget()
	a := login(t, "slug-owner@example.com")
	inv := createInv(t, a, "sage")
	_, out := a.do("GET", "/v1/invitations/"+inv, nil)
	first := out["invitation"].(map[string]any)["slug"].(string)

	// before the first publish: free, and no alias is kept
	if st, out := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": "  Draf Saja  "}); st != 200 || out["invitation"].(map[string]any)["slug"] != "draf-saja" {
		t.Fatalf("draft slug change: %d %v", st, out)
	}
	if st, out := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": first}); st != 200 || out["invitation"].(map[string]any)["slug_changes_left"] != float64(3) {
		t.Fatalf("draft changes must be free: %d %v", st, out)
	}

	pay(t, a, inv, "new", "basic")
	if st, out := a.do("POST", "/v1/invitations/"+inv+"/publish", nil); st != 200 {
		t.Fatalf("publish %d %v", st, out)
	}
	st, out := a.do("POST", "/v1/invitations/"+inv+"/guests", map[string]any{"name": "Budi", "phone": "081234567890"})
	if st != 201 {
		t.Fatalf("guest %d %v", st, out)
	}
	oldLink, _ := url.Parse(out["guest"].(map[string]any)["link"].(string))

	// validation and availability
	for in, want := range map[string]int{"ab": 422, "admin": 422, strings.Repeat("x", 41): 422, first: 422} {
		if st, out := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": in}); st != want {
			t.Fatalf("slug %q: %d %v", in, st, out)
		}
	}
	other := login(t, "slug-other@example.com")
	oinv := createInv(t, other, "sage")
	if _, out := other.do("GET", "/v1/invitations/"+oinv+"/slug-check?slug="+first, nil); out["available"] != false {
		t.Fatalf("someone else's slug shows as free: %v", out)
	}

	if _, out := a.do("GET", "/v1/invitations/"+inv+"/slug-check?slug=Amira%20%26%20Yogi", nil); out["slug"] != "amira-yogi" || out["available"] != true {
		t.Fatalf("check: %v", out)
	}
	st, out = a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": "amira-yogi"})
	if st != 200 || out["old_slug"] != first || out["invitation"].(map[string]any)["slug_changes_left"] != float64(2) {
		t.Fatalf("change: %d %v", st, out)
	}

	// the old link, also a guest's personal one, still opens the invitation and names the current slug
	guest := newClient(t)
	st, out = guest.do("GET", "/v1/public/invitations/"+first+"?"+oldLink.RawQuery, nil)
	if st != 200 || out["slug"] != "amira-yogi" || out["guest"].(map[string]any)["name"] != "Budi" {
		t.Fatalf("old personal link: %d %v", st, out)
	}
	if st, _ := guest.do("POST", "/v1/public/"+first+"/rsvp?"+oldLink.RawQuery, map[string]any{"attending": true, "pax": 2}); st != 200 {
		t.Fatalf("rsvp through old link: %d", st)
	}
	if st, out := guest.do("GET", "/v1/public/invitations/amira-yogi", nil); st != 200 || out["slug"] != "amira-yogi" {
		t.Fatalf("new link: %d %v", st, out)
	}
	_, out = a.do("GET", "/v1/invitations/"+inv+"/guests", nil)
	if l := out["guests"].([]any)[0].(map[string]any)["link"].(string); !strings.Contains(l, "/i/amira-yogi?") {
		t.Fatalf("guest links must use the new slug: %s", l)
	}

	// nobody else can take the old link (it still belongs to these guests), or the new one
	for _, s := range []string{first, "amira-yogi"} {
		if st, out := other.do("PUT", "/v1/invitations/"+oinv+"/slug", map[string]any{"slug": s}); st != 409 {
			t.Fatalf("other owner took %s: %d %v", s, st, out)
		}
	}

	// taking back our own old link works; the quota stops at 3 changes after publishing
	if st, out := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": first}); st != 200 {
		t.Fatalf("reclaim own old link: %d %v", st, out)
	}
	if st, out := guest.do("GET", "/v1/public/invitations/amira-yogi", nil); st != 200 || out["slug"] != first {
		t.Fatalf("second alias: %d %v", st, out)
	}
	if st, _ := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": "amira-yogi-2027"}); st != 200 {
		t.Fatal("third change")
	}
	if st, out := a.do("PUT", "/v1/invitations/"+inv+"/slug", map[string]any{"slug": "amira-yogi-final"}); st != 403 {
		t.Fatalf("fourth change must be refused: %d %v", st, out)
	}
	for _, s := range []string{first, "amira-yogi", "amira-yogi-2027"} {
		if st, out := guest.do("GET", "/v1/public/invitations/"+s, nil); st != 200 || out["slug"] != "amira-yogi-2027" {
			t.Fatalf("%s: %d %v", s, st, out)
		}
	}
	if st, _ := guest.do("GET", "/v1/public/invitations/draf-saja", nil); st != 404 {
		t.Fatalf("a link used only before publishing is not kept: %d", st)
	}
}
