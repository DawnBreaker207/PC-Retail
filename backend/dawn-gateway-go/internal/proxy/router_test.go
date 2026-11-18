package proxy

import "testing"

func TestMatchPath(t *testing.T) {
	cases := []struct {
		path, pattern string
		want          bool
	}{
		{"/api/v1/cart", "/api/v1/cart/", true},        // collection root
		{"/api/v1/cart/items", "/api/v1/cart/", true},  // sub-path
		{"/api/v1/cartx", "/api/v1/cart/", false},      // must not over-match
		{"/api/v1/notifications", "/api/v1/notifications", true},
		{"/api/v1/notifications/1/read", "/api/v1/notifications", true},
		{"/api/v1/auth/login", "/api/v1/auth/login", true},
		{"/api/v1/auth/loginx", "/api/v1/auth/login", false},
	}
	for _, c := range cases {
		if got := matchPath(c.path, c.pattern); got != c.want {
			t.Errorf("matchPath(%q, %q) = %v, want %v", c.path, c.pattern, got, c.want)
		}
	}
}
