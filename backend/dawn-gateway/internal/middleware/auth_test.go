package middleware

import (
	"net/http"
	"testing"
)

func TestIsPublic(t *testing.T) {
	tests := []struct {
		name   string
		method string
		path   string
		want   bool
	}{
		{"get brands exact", http.MethodGet, "/api/v1/brands", true},
		{"post brands exact requires jwt", http.MethodPost, "/api/v1/brands", false},
		{"delete brand by id requires jwt", http.MethodDelete, "/api/v1/brands/10", false},
		{"get sku detail", http.MethodGet, "/api/v1/skus/10", true},
		{"put sku detail requires jwt", http.MethodPut, "/api/v1/skus/10", false},
		{"post sku view stays public", http.MethodPost, "/api/v1/skus/10/view", true},
		{"post ai fraud requires jwt", http.MethodPost, "/api/v1/ai/fraud/score", false},
		{"post ai embedding requires jwt", http.MethodPost, "/api/v1/ai/embeddings/10", false},
		{"get ai recommend stays public", http.MethodGet, "/api/v1/ai/recommendations/10", true},
		{"post guest checkout stays public", http.MethodPost, "/api/v1/orders/guest-checkout", true},
		{"post ratings requires jwt", http.MethodPost, "/api/v1/ratings/", false},
		{"get ratings stays public", http.MethodGet, "/api/v1/ratings/sku/10", true},
		{"internal endpoint requires jwt", http.MethodGet, "/internal/skus/10", false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := isPublic(tc.method, tc.path)
			if got != tc.want {
				t.Errorf("isPublic(%q, %q) = %v, want %v", tc.method, tc.path, got, tc.want)
			}
		})
	}
}
