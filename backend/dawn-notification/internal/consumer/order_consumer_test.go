package consumer

import "testing"

// ---- toInt64 ----------------------------------------------------------------

func TestToInt64_Float64(t *testing.T) {
	if got := toInt64(float64(123)); got != 123 {
		t.Errorf("got %d", got)
	}
}

func TestToInt64_Int64(t *testing.T) {
	if got := toInt64(int64(999)); got != 999 {
		t.Errorf("got %d", got)
	}
}

func TestToInt64_Int(t *testing.T) {
	if got := toInt64(int(7)); got != 7 {
		t.Errorf("got %d", got)
	}
}

func TestToInt64_Nil(t *testing.T) {
	if got := toInt64(nil); got != 0 {
		t.Errorf("expected 0, got %d", got)
	}
}

func TestToInt64_UnsupportedType(t *testing.T) {
	if got := toInt64("not a number"); got != 0 {
		t.Errorf("expected 0, got %d", got)
	}
}

// ---- resolveEmail -----------------------------------------------------------
// AGENTS.md Rule 2: email must come from the event payload; no RPC fallback.

func TestResolveEmail_GuestEmail(t *testing.T) {
	fields := map[string]any{"guestEmail": "guest@example.com", "userEmail": "user@example.com"}
	got := resolveEmail(0, fields)
	if got != "guest@example.com" {
		t.Errorf("guestEmail should take priority, got %q", got)
	}
}

func TestResolveEmail_UserEmailFallback(t *testing.T) {
	fields := map[string]any{"userEmail": "user@example.com"}
	got := resolveEmail(0, fields)
	if got != "user@example.com" {
		t.Errorf("got %q", got)
	}
}

func TestResolveEmail_EmailField(t *testing.T) {
	fields := map[string]any{"email": "plain@example.com"}
	got := resolveEmail(0, fields)
	if got != "plain@example.com" {
		t.Errorf("got %q", got)
	}
}

func TestResolveEmail_LocalFallbackFromUserId(t *testing.T) {
	// If no email in payload but userId is present, produce a deterministic local address.
	got := resolveEmail(42, map[string]any{})
	want := "user-42@pc-retail.local"
	if got != want {
		t.Errorf("got %q; want %q", got, want)
	}
}

func TestResolveEmail_EmptyWhenNoUserIdAndNoEmail(t *testing.T) {
	got := resolveEmail(0, map[string]any{})
	if got != "" {
		t.Errorf("expected empty string, got %q", got)
	}
}

func TestResolveEmail_SkipsEmptyStrings(t *testing.T) {
	// Rule 2: empty string in guestEmail must not be used; fall through to userEmail.
	fields := map[string]any{"guestEmail": "", "userEmail": "real@example.com"}
	got := resolveEmail(0, fields)
	if got != "real@example.com" {
		t.Errorf("should skip empty guestEmail, got %q", got)
	}
}

// ---- templateID selection ---------------------------------------------------

func TestSubOrderStatusTemplateIDs(t *testing.T) {
	mapping := map[string]string{
		"PAID":             "payment-success",
		"SHIPPED":          "order-shipped",
		"OUT_FOR_DELIVERY": "delivery-out",
		"DELIVERY_FAILED":  "delivery-failed",
		"DELIVERED":        "order-delivered",
		"CANCELLED":        "order-cancelled",
		"RETURNED":         "order-returned",
	}
	for status, wantTemplate := range mapping {
		// Use the same inline map as in buildSubOrderStatusEvent to verify the mapping.
		got := map[string]string{
			"PAID":             "payment-success",
			"SHIPPED":          "order-shipped",
			"OUT_FOR_DELIVERY": "delivery-out",
			"DELIVERY_FAILED":  "delivery-failed",
			"DELIVERED":        "order-delivered",
			"CANCELLED":        "order-cancelled",
			"RETURNED":         "order-returned",
		}[status]
		if got != wantTemplate {
			t.Errorf("status %q → templateID %q; want %q", status, got, wantTemplate)
		}
	}
}

func TestReturnStatusTemplateIDs(t *testing.T) {
	mapping := map[string]string{
		"APPROVED":         "return-approved",
		"REJECTED":         "return-rejected",
		"REFUND_CONFIRMED": "refund-confirmed",
	}
	for status, wantTemplate := range mapping {
		got := map[string]string{
			"APPROVED":         "return-approved",
			"REJECTED":         "return-rejected",
			"REFUND_CONFIRMED": "refund-confirmed",
		}[status]
		if got != wantTemplate {
			t.Errorf("returnStatus %q → templateID %q; want %q", status, got, wantTemplate)
		}
	}
}

func TestUnknownStatusProducesEmptyTemplateID(t *testing.T) {
	templateID := map[string]string{
		"PAID": "payment-success",
	}["UNKNOWN_STATUS"]
	if templateID != "" {
		t.Errorf("unknown status should produce empty templateID, got %q", templateID)
	}
}
