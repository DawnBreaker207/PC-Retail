package middleware

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"strings"

	"dawn-gateway/internal/jwks"
	"dawn-gateway/internal/security"

	"github.com/redis/go-redis/v9"
)

// AuthMiddleware implements Rule 10 (Zero-Trust Identity at API Gateway):
// - Strips all client-supplied identity headers unconditionally
// - Verifies the cryptographic JWT token
// - Injects identity headers derived exclusively from the verified token
type AuthMiddleware struct {
	verifier   *jwks.Verifier
	redis      *redis.Client
	extraHosts []string
}

func NewAuthMiddleware(v *jwks.Verifier, rdb *redis.Client, extraHosts []string) *AuthMiddleware {
	return &AuthMiddleware{verifier: v, redis: rdb, extraHosts: extraHosts}
}

// publicExact are paths that match exactly and need no JWT (any method).
var publicExact = map[string]bool{
	"/api/v1/cart/guest":           true,
	"/api/v1/orders/guest-checkout": true,
	"/actuator/health":             true,
	"/actuator/health/liveness":    true,
	"/actuator/health/readiness":   true,
}

// publicReadOnlyExact are exact paths that need no JWT only for GET/HEAD.
var publicReadOnlyExact = map[string]bool{
	"/api/v1/brands":      true,
	"/api/v1/categories":  true,
	"/api/v1/skus":        true,
	"/api/v1/stores":      true,
	"/api/v1/articles":    true,
	"/api/v1/installment": true,
}

// publicPrefixes are path prefixes that need no JWT (any method).
var publicPrefixes = []string{
	"/api/v1/auth/",
	"/api/v1/installment/",
	"/api/v1/builder/",
	"/api/v1/ai/",
	"/api/v1/cart/guest/",
	"/api/v1/payments/callback/",
	"/api/v1/payments/webhook/",
	"/api/v1/recommendations/",
	"/pc-retail/",
	"/ws/",
	"/actuator/health/",
}

// publicReadOnlyPrefixes need no JWT only for GET/HEAD requests.
var publicReadOnlyPrefixes = []string{
	"/api/v1/brands/",
	"/api/v1/categories/",
	"/api/v1/skus/",
	"/api/v1/stores/",
	"/api/v1/articles/",
	"/api/v1/promotion/",
	"/api/v1/ratings/",
}

// privateAIPrefixes require JWT even though /api/v1/ai/ is otherwise public.
var privateAIPrefixes = []string{
	"/api/v1/ai/fraud/",
	"/api/v1/ai/embeddings/",
}

func isPublic(method, path string) bool {
	for _, prefix := range privateAIPrefixes {
		if strings.HasPrefix(path, prefix) {
			return false
		}
	}
	if publicExact[path] {
		return true
	}
	isRead := method == http.MethodGet || method == http.MethodHead
	if isRead && publicReadOnlyExact[path] {
		return true
	}
	// Keep anonymous SKU view tracking working.
	if method == http.MethodPost && strings.HasPrefix(path, "/api/v1/skus/") && strings.HasSuffix(path, "/view") {
		return true
	}
	for _, prefix := range publicPrefixes {
		if strings.HasPrefix(path, prefix) {
			return true
		}
	}
	if isRead {
		for _, prefix := range publicReadOnlyPrefixes {
			if strings.HasPrefix(path, prefix) {
				return true
			}
		}
	}
	return false
}

func (m *AuthMiddleware) Handle(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path

		// Distributed tracing: propagate existing correlation ID or generate a new one
		correlationID := r.Header.Get("X-Correlation-Id")
		if correlationID == "" {
			correlationID = newCorrelationID()
		}
		w.Header().Set("X-Correlation-Id", correlationID)

		// Anti-SSRF: validate Host header before any further processing
		if !security.ValidateHost(r, m.extraHosts) {
			slog.Warn("rejected invalid host header", "host", r.Host, "remote", r.RemoteAddr)
			writeJSON(w, http.StatusBadRequest, "Invalid or untrusted Host header")
			return
		}

		// Block automated vulnerability scanners at the Gateway
		ua := strings.ToLower(r.UserAgent())
		for _, sig := range []string{"sqlmap", "nikto", "dirbuster", "acunetix", "masscan", "zgrab", "wprecon"} {
			if strings.Contains(ua, sig) {
				slog.Warn("blocked automated scanner", "ua", r.UserAgent(), "path", path)
				writeJSON(w, http.StatusForbidden, "Forbidden: Automated scanner blocked")
				return
			}
		}

		// Block internal service paths — these should never be reachable from outside
		if strings.HasPrefix(path, "/api/v1/internal/") {
			writeJSON(w, http.StatusNotFound, "Not found")
			return
		}
		// Block non-health actuator endpoints (including prometheus) to prevent info leakage
		if strings.HasPrefix(path, "/actuator") &&
			!strings.HasPrefix(path, "/actuator/health") {
			writeJSON(w, http.StatusNotFound, "Not found")
			return
		}

		// Rule 10 — Zero-Trust: unconditionally strip all client-supplied identity headers.
		// A client could send X-User-Id: 1 (admin) to impersonate another user.
		// Downstream services trust these headers ONLY because we set them here after JWT verification.
		r = r.Clone(r.Context())
		r.Header.Del("X-User-Id")
		r.Header.Del("X-User-Role")
		r.Header.Del("X-User-Roles")
		r.Header.Del("Origin")
		r.Header.Set("X-Correlation-Id", correlationID)

		// CORS preflight or public path: forward without JWT verification
		if r.Method == http.MethodOptions || isPublic(r.Method, path) {
			next.ServeHTTP(w, r)
			return
		}

		// Extract Bearer token from Authorization header
		token := bearerToken(r)
		if token == "" {
			writeJSON(w, http.StatusUnauthorized, "Missing access token")
			return
		}

		// Verify JWT: signature (RS256 against JWKS) + expiry + issuer
		claims, err := m.verifier.Verify(token)
		if err != nil {
			slog.Debug("rejected invalid token", "path", path, "err", err)
			writeJSON(w, http.StatusUnauthorized, "Invalid or expired access token")
			return
		}

		// Redis blacklist check — 3 patterns to cover all revocation scenarios:
		// 1. Direct token stored on logout (immediate revocation for that session)
		// 2. SHA-256 hash of token (compact; used by password-change flows in dawn-auth)
		// 3. User-level revocation timestamp (account lock → ALL tokens for that user invalid)
		revoked, err := m.isBlacklisted(r.Context(), token, claims)
		if err != nil {
			// Fail open: a Redis outage should not block legitimate users, but log it
			slog.Warn("blacklist check error — failing open", "err", err)
		}
		if revoked {
			writeJSON(w, http.StatusUnauthorized, "Access token has been revoked")
			return
		}

		// Inject verified identity so downstream services can authorize without re-verifying JWT
		if claims.ID != 0 {
			r.Header.Set("X-User-Id", fmt.Sprintf("%d", claims.ID))
		}
		if claims.Role != "" {
			r.Header.Set("X-User-Role", claims.Role)
		}

		next.ServeHTTP(w, r)
	})
}

func (m *AuthMiddleware) isBlacklisted(ctx context.Context, token string, claims *jwks.Claims) (bool, error) {
	if m.redis == nil {
		return false, nil
	}

	tokenHash := sha256Base64(token)

	pipe := m.redis.Pipeline()
	check1 := pipe.Exists(ctx, "jwt:blacklist:"+token)
	check2 := pipe.Exists(ctx, "auth:blacklist:"+tokenHash)
	var check3 *redis.StringCmd
	if claims.ID != 0 {
		check3 = pipe.Get(ctx, fmt.Sprintf("user:revoked_at:%d", claims.ID))
	}
	if _, err := pipe.Exec(ctx); err != nil && err != redis.Nil {
		return false, err
	}

	if check1.Val() > 0 || check2.Val() > 0 {
		return true, nil
	}
	if check3 != nil && check3.Err() == nil {
		var revokedAt int64
		if _, err := fmt.Sscanf(check3.Val(), "%d", &revokedAt); err == nil {
			if !claims.IssuedAt.IsZero() && claims.IssuedAt.UnixMilli() < revokedAt {
				return true, nil
			}
		}
	}
	return false, nil
}

func bearerToken(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if strings.HasPrefix(h, "Bearer ") {
		return h[7:]
	}
	return ""
}

func sha256Base64(input string) string {
	h := sha256.Sum256([]byte(input))
	return base64.StdEncoding.EncodeToString(h[:])
}

func writeJSON(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	body, _ := json.Marshal(map[string]any{"code": status, "message": message})
	_, _ = w.Write(body)
}

func newCorrelationID() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "unknown"
	}
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x",
		b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
