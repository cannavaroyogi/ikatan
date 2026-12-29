package auth

import "testing"

func TestIPBucket(t *testing.T) {
	for in, want := range map[string]string{
		"203.0.113.7":                 "203.0.113.7",
		"2001:db8:1:2:aaaa::1":        "2001:db8:1:2::/64",
		"2001:db8:1:2:ffff:ffff:0:99": "2001:db8:1:2::/64",
		"::ffff:198.51.100.4":         "198.51.100.4",
		"not-an-ip":                   "not-an-ip",
	} {
		if got := ipBucket(in); got != want {
			t.Errorf("ipBucket(%q) = %q, want %q", in, got, want)
		}
	}
}
