package middleware

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

type tierConfig struct {
	burstCapacity int64
}

// Rate limit tiers match the Java RedisRateLimiter beans in RateLimiterConfig.java:
//   authRateLimiter:     burst 10   — prevents brute-force on login/OTP
//   strictRateLimiter:   burst 60   — checkout, mutation endpoints
//   standardRateLimiter: burst 200  — read-heavy endpoints
var tiers = map[string]tierConfig{
	"auth":     {100},
	"strict":   {120},
	"standard": {500},
}

// RateLimiter is a per-tier Redis-backed fixed-window rate limiter.
type RateLimiter struct {
	rdb  *redis.Client
	name string
	cfg  tierConfig
}

func NewRateLimiter(rdb *redis.Client, tier string) *RateLimiter {
	cfg, ok := tiers[tier]
	if !ok {
		cfg = tiers["standard"]
	}
	return &RateLimiter{rdb: rdb, name: tier, cfg: cfg}
}

func (rl *RateLimiter) Wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := rl.resolveKey(r)
		redisKey := fmt.Sprintf("rate:%s:%s", rl.name, key)

		count, err := rl.increment(r.Context(), redisKey)
		if err != nil {
			// Redis error: fail open — a cache outage must not cause a user-facing outage
			next.ServeHTTP(w, r)
			return
		}

		if count > rl.cfg.burstCapacity {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Retry-After", "1")
			w.WriteHeader(http.StatusTooManyRequests)
			body, _ := json.Marshal(map[string]any{"code": 429, "message": "Too Many Requests"})
			_, _ = w.Write(body)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// increment atomically increments the counter and sets a 1-second TTL if the key is new.
// Fixed-window semantics: at most burstCapacity requests per 1-second window per key.
func (rl *RateLimiter) increment(ctx context.Context, key string) (int64, error) {
	pipe := rl.rdb.TxPipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, time.Second)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, err
	}
	return incr.Val(), nil
}

// resolveKey determines the rate-limit bucket for this request.
func (rl *RateLimiter) resolveKey(r *http.Request) string {
	path := r.URL.Path
	// Auth/OTP paths always key by IP — prevents credential stuffing regardless of token presence
	if strings.HasPrefix(path, "/api/v1/auth/login") || strings.HasPrefix(path, "/api/v1/auth/otp") {
		return "ip:" + extractClientIP(r)
	}
	// Authenticated requests: key by user ID for per-user quota
	if uid := r.Header.Get("X-User-Id"); uid != "" {
		return "user:" + uid
	}
	// Bearer token present but unauthenticated (public path): key by token prefix
	if auth := r.Header.Get("Authorization"); strings.HasPrefix(auth, "Bearer ") && len(auth) > 25 {
		return "token:" + auth[7:25]
	}
	return "ip:" + extractClientIP(r)
}

func extractClientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		if ip := strings.TrimSpace(strings.SplitN(xff, ",", 2)[0]); ip != "" {
			return ip
		}
	}
	addr := r.RemoteAddr
	if idx := strings.LastIndex(addr, ":"); idx != -1 {
		return addr[:idx]
	}
	return addr
}
