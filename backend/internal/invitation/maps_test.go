package invitation

import "testing"

func TestValidMapsURL(t *testing.T) {
	ok := []string{
		"https://maps.app.goo.gl/abc123XYZ",
		"https://maps.app.goo.gl/abc123XYZ/",
		"https://maps.app.goo.gl/abc123?g_st=iw",
		"https://www.google.com/maps/place/Gedung+Sate/@-6.9,107.6,17z",
		"https://www.google.com/maps?q=Bandung",
		"https://maps.google.com/?q=-6.9,107.6",
		"https://google.co.id/maps/dir//Bandung",
	}
	bad := []string{
		"", "https://maps.app.goo.gl/", "https://maps.app.goo.gl", "https://maps.app.goo.gl/ab",
		"https://goo.gl/maps/abc123", "https://www.google.com/maps", "https://www.google.com/maps/",
		"http://maps.app.goo.gl/abc123", "javascript:alert(1)", "https://evil.example/maps/x",
		"https://www.google.com/search?q=x", "https://user@maps.app.goo.gl/abc123",
	}
	for _, u := range ok {
		if !ValidMapsURL(u) {
			t.Errorf("should accept %q", u)
		}
	}
	for _, u := range bad {
		if ValidMapsURL(u) {
			t.Errorf("should reject %q", u)
		}
	}
}
