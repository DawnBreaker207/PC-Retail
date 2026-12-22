package jwks

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/lestrrat-go/jwx/v2/jwk"
	"github.com/lestrrat-go/jwx/v2/jwt"
)

// Claims holds the verified identity extracted from a JWT.
// This project stores user identity in claim "id" (not "sub") and role in "role".
type Claims struct {
	ID        int64
	Role      string
	IssuedAt  time.Time
	ExpiresAt time.Time
}

// Verifier fetches and caches a JWKS, and uses it to verify RS256 JWTs.
// Keys are refreshed in the background every 10 minutes.
type Verifier struct {
	uri    string
	mu     sync.RWMutex
	keyset jwk.Set
}

func New(ctx context.Context, uri string) (*Verifier, error) {
	v := &Verifier{uri: uri}
	if err := v.fetch(ctx); err != nil {
		return nil, err
	}
	return v, nil
}

func (v *Verifier) fetch(ctx context.Context) error {
	set, err := jwk.Fetch(ctx, v.uri)
	if err != nil {
		return fmt.Errorf("fetch JWKS from %s: %w", v.uri, err)
	}
	v.mu.Lock()
	v.keyset = set
	v.mu.Unlock()
	slog.Info("JWKS fetched", "uri", v.uri, "keys", set.Len())
	return nil
}

// RefreshLoop runs in a goroutine and refreshes the keyset periodically.
// A stale key set causes legitimate tokens to fail — refresh before TTL expires.
func (v *Verifier) RefreshLoop(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := v.fetch(ctx); err != nil {
				slog.Warn("JWKS refresh failed", "err", err)
			}
		}
	}
}

// Verify validates the JWT signature against the cached keyset and returns claims.
// It rejects expired tokens and enforces a 30s clock-skew tolerance.
func (v *Verifier) Verify(tokenString string) (*Claims, error) {
	v.mu.RLock()
	keyset := v.keyset
	v.mu.RUnlock()

	token, err := jwt.Parse(
		[]byte(tokenString),
		jwt.WithKeySet(keyset),
		jwt.WithValidate(true),
		jwt.WithAcceptableSkew(30*time.Second),
	)
	if err != nil {
		return nil, fmt.Errorf("invalid token: %w", err)
	}

	claims := &Claims{
		IssuedAt:  token.IssuedAt(),
		ExpiresAt: token.Expiration(),
	}

	// Extract "id" claim (this project uses "id", not "sub", for user identity)
	if idVal, ok := token.Get("id"); ok {
		switch vt := idVal.(type) {
		case float64:
			claims.ID = int64(vt)
		case int64:
			claims.ID = vt
		case int:
			claims.ID = int64(vt)
		}
	}

	if roleVal, ok := token.Get("role"); ok {
		claims.Role, _ = roleVal.(string)
	}

	return claims, nil
}
