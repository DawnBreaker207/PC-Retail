package security

import (
	"net/http"
	"strings"
)

// defaultAllowedHosts are always permitted regardless of configuration.
// Prevents Host-Header Poisoning / SSRF when the gateway is behind a load balancer.
var defaultAllowedHosts = map[string]bool{
	"localhost":             true,
	"127.0.0.1":            true,
	"::1":                  true,
	"0.0.0.0":              true,
	"host.docker.internal": true,
	"gateway":              true,
	"dawn-gateway":         true,
	"web":                  true,
	"frontend":             true,
	"pcretail.com":         true,
	"pc-retail.com":        true,
}

// ValidateHost returns false if the request carries a suspicious Host header
// that could be used for SSRF, cache-poisoning, or Host-header injection.
func ValidateHost(r *http.Request, extraAllowed []string) bool {
	// Multiple Host headers = header injection attempt
	if len(r.Header["Host"]) > 1 {
		return false
	}

	host := r.Host
	if host == "" {
		return true // internal calls without Host header are OK
	}
	if !isAllowedHost(host, extraAllowed) {
		return false
	}

	// Also validate X-Forwarded-Host (set by upstream load balancers / ingress)
	for _, fwd := range r.Header["X-Forwarded-Host"] {
		for _, part := range strings.Split(fwd, ",") {
			if !isAllowedHost(strings.TrimSpace(part), extraAllowed) {
				return false
			}
		}
	}
	return true
}

func isAllowedHost(rawHost string, extra []string) bool {
	if rawHost == "" {
		return true
	}
	host := cleanHost(rawHost)
	if host == "" {
		return false
	}
	// Reject path traversal and injection characters
	if strings.ContainsAny(host, "/\\@\r\n ") {
		return false
	}
	if defaultAllowedHosts[host] {
		return true
	}
	if strings.HasSuffix(host, ".pcretail.com") ||
		strings.HasSuffix(host, ".pc-retail.com") ||
		strings.HasSuffix(host, ".local") {
		return true
	}
	for _, allowed := range extra {
		allowed = strings.ToLower(strings.TrimSpace(allowed))
		if allowed == "" {
			continue
		}
		if strings.HasPrefix(allowed, "*.") {
			if strings.HasSuffix(host, allowed[1:]) {
				return true
			}
		} else if host == allowed {
			return true
		}
	}
	return false
}

func cleanHost(raw string) string {
	h := strings.ToLower(strings.TrimSpace(raw))
	// Handle IPv6 bracket notation: [::1]:port → ::1
	if strings.HasPrefix(h, "[") {
		end := strings.Index(h, "]")
		if end == -1 {
			return ""
		}
		return h[1:end]
	}
	// Strip port from host:port (only if not an IPv6 without brackets)
	if idx := strings.LastIndex(h, ":"); idx != -1 && !strings.Contains(h[:idx], ":") {
		h = h[:idx]
	}
	return h
}
