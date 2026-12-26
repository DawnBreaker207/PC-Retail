package proxy

import (
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"time"

	"dawn-gateway/internal/config"
	"dawn-gateway/internal/middleware"

	"github.com/redis/go-redis/v9"
)

type route struct {
	handler  http.Handler // pre-wrapped with rate limiter
	prefixes []string
}

// Router matches incoming requests to the correct upstream and applies rate limiting.
// Routes are ordered: first match wins, so more specific paths come before catch-alls.
type Router struct {
	routes      []*route
	healthReply []byte
}

func NewRouter(cfg *config.Config, rdb *redis.Client) *Router {
	auth := newProxy(cfg.AuthServiceURL)
	order := newProxy(cfg.OrderServiceURL)
	inventory := newProxy(cfg.InventoryServiceURL)
	payment := newProxy(cfg.PaymentServiceURL)
	catalog := newProxy(cfg.CatalogServiceURL)
	user := newProxy(cfg.UserServiceURL)
	ai := newProxy(cfg.AIServiceURL)
	notification := newProxy(cfg.NotificationServiceURL)
	seaweedfs := newProxy(cfg.SeaweedFSURL)

	authRL := middleware.NewRateLimiter(rdb, "auth")
	strictRL := middleware.NewRateLimiter(rdb, "strict")
	standardRL := middleware.NewRateLimiter(rdb, "standard")

	health, _ := json.Marshal(map[string]string{"status": "UP"})

	routes := []*route{
		// Phone OTP is served by dawn-user (/auth/otp), login by dawn-auth.
		// Both get the strictest rate limit (brute-force prevention).
		{prefixes: []string{"/api/v1/auth/otp/"}, handler: authRL.Wrap(user)},
		{prefixes: []string{"/api/v1/auth/login"}, handler: authRL.Wrap(auth)},
		{prefixes: []string{"/api/v1/auth/"}, handler: strictRL.Wrap(auth)},

		// User service
		{prefixes: []string{"/api/v1/users/", "/api/v1/wishlist/"}, handler: strictRL.Wrap(user)},

		// AI / recommendations
		{prefixes: []string{"/api/v1/ai/", "/api/v1/recommendations/"}, handler: standardRL.Wrap(ai)},

		// Inventory — specific admin sub-paths come BEFORE the generic /api/v1/admin/** order route
		{prefixes: []string{"/api/v1/admin/stock-takes/"}, handler: standardRL.Wrap(inventory)},
		{prefixes: []string{"/api/v1/stores", "/api/v1/admin/stores"}, handler: standardRL.Wrap(inventory)},
		{prefixes: []string{"/api/v1/inventory/"}, handler: standardRL.Wrap(inventory)},

		// Order service — includes /api/v1/admin/** catch-all (after inventory specifics above)
		{
			prefixes: []string{
				"/api/v1/orders/", "/api/v1/cart/", "/api/v1/promotion/",
				"/api/v1/articles", "/api/v1/vouchers/", "/api/v1/staff/",
				"/api/v1/sub-orders/", "/api/v1/return-requests/",
				"/api/v1/reviews/", "/api/v1/shipping/", "/api/v1/admin/",
			},
			handler: strictRL.Wrap(order),
		},

		// Payment
		{prefixes: []string{"/api/v1/payments/", "/api/v1/tax/", "/api/v1/installment"}, handler: strictRL.Wrap(payment)},

		// Notifications (NOTE: points to dawn-order, not dawn-notification — see OPS.md)
		{prefixes: []string{"/api/v1/notifications"}, handler: standardRL.Wrap(notification)},

		// Ratings served by catalog
		{prefixes: []string{"/api/v1/ratings/"}, handler: standardRL.Wrap(catalog)},

		// SeaweedFS static assets — no rate limit (static files, CDN-like)
		{prefixes: []string{"/pc-retail/"}, handler: seaweedfs},

		// Catch-all → catalog (products, categories, skus, builder, etc.)
		{prefixes: []string{"/"}, handler: standardRL.Wrap(catalog)},
	}

	return &Router{routes: routes, healthReply: health}
}

func (r *Router) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	path := req.URL.Path

	// Gateway health endpoints — served by the gateway itself, not proxied upstream
	if strings.HasPrefix(path, "/actuator/health") || strings.HasPrefix(path, "/actuator/prometheus") {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(r.healthReply)
		return
	}

	for _, rt := range r.routes {
		if matchAny(path, rt.prefixes) {
			rt.handler.ServeHTTP(w, req)
			return
		}
	}

	http.NotFound(w, req)
}

// matchAny returns true if path matches any of the given patterns.
// A pattern without a trailing slash matches the path exactly OR path/{anything}.
// A pattern with a trailing slash matches any path that starts with it.
func matchAny(path string, patterns []string) bool {
	for _, p := range patterns {
		if matchPath(path, p) {
			return true
		}
	}
	return false
}

func matchPath(path, pattern string) bool {
	if path == pattern {
		return true
	}
	if strings.HasSuffix(pattern, "/") {
		// Like Spring's /**, the collection root matches too: /api/v1/cart == /api/v1/cart/**
		return path == strings.TrimSuffix(pattern, "/") || strings.HasPrefix(path, pattern)
	}
	return strings.HasPrefix(path, pattern+"/")
}

func newProxy(rawURL string) http.Handler {
	target, err := url.Parse(rawURL)
	if err != nil {
		panic("invalid upstream URL: " + rawURL)
	}
	p := httputil.NewSingleHostReverseProxy(target)
	p.Transport = &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout:   3 * time.Second,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		MaxIdleConns:          200,
		MaxIdleConnsPerHost:   50,
		IdleConnTimeout:       90 * time.Second,
		ResponseHeaderTimeout: 15 * time.Second,
	}

	// Override director: preserve the original request path, only rewrite scheme+host.
	// Also set Host header to match the upstream so Spring Boot doesn't reject mismatched hosts.
	origDirector := p.Director
	p.Director = func(req *http.Request) {
		origDirector(req)
		req.Host = target.Host
	}

	p.ErrorHandler = func(w http.ResponseWriter, r *http.Request, err error) {
		slog.Error("upstream proxy error", "upstream", rawURL, "path", r.URL.Path, "err", err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadGateway)
		body, _ := json.Marshal(map[string]any{"code": 502, "message": "Upstream service unavailable"})
		_, _ = w.Write(body)
	}

	return p
}
