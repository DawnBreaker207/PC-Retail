package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestExtractClientIP_UntrustedDirectClientIgnoresXFF(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", nil)
	req.RemoteAddr = "203.0.113.10:54321"
	req.Header.Set("X-Forwarded-For", "198.51.100.99")

	got := extractClientIP(req)
	if got != "203.0.113.10" {
		t.Fatalf("expected direct remote IP 203.0.113.10, got %s", got)
	}
}

func TestExtractClientIP_TrustedProxyTakesRightmostUntrustedHop(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", nil)
	req.RemoteAddr = "10.42.0.5:43210"
	// Client prepended spoofed 1.2.3.4; proxy appended real client 198.51.100.42
	req.Header.Set("X-Forwarded-For", "1.2.3.4, 198.51.100.42")

	got := extractClientIP(req)
	if got != "198.51.100.42" {
		t.Fatalf("expected rightmost untrusted IP 198.51.100.42, got %s", got)
	}
}

func TestExtractClientIP_TrustedProxySkipsInternalHops(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", nil)
	req.RemoteAddr = "127.0.0.1:8080"
	req.Header.Set("X-Forwarded-For", "1.2.3.4, 198.51.100.77, 10.42.0.1")

	got := extractClientIP(req)
	if got != "198.51.100.77" {
		t.Fatalf("expected 198.51.100.77, got %s", got)
	}
}

func TestExtractClientIP_FallbackWithoutXFF(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/products", nil)
	req.RemoteAddr = "198.51.100.12:12345"

	got := extractClientIP(req)
	if got != "198.51.100.12" {
		t.Fatalf("expected 198.51.100.12, got %s", got)
	}
}
