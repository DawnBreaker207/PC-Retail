package service

import "testing"

func TestResolveSubject_KnownTemplates(t *testing.T) {
	cases := []struct {
		templateID string
		want       string
	}{
		{"order-created", "Đặt hàng thành công – PC Retail"},
		{"payment-success", "Thanh toán thành công – PC Retail"},
		{"otp-verification", "Mã xác thực OTP – PC Retail"},
		{"password-reset", "Yêu cầu đặt lại mật khẩu – PC Retail"},
		{"order-shipped", "Đơn hàng đang trên đường giao – PC Retail"},
		{"delivery-out", "Shipper đang giao hàng đến bạn – PC Retail"},
		{"delivery-failed", "Giao hàng thất bại – PC Retail sẽ liên hệ lại"},
		{"order-delivered", "Đơn hàng đã giao thành công – PC Retail"},
		{"return-approved", "Yêu cầu trả hàng được chấp nhận – PC Retail"},
		{"return-rejected", "Yêu cầu trả hàng bị từ chối – PC Retail"},
		{"refund-confirmed", "Hoàn tiền đã được xử lý – PC Retail"},
		{"order-cancelled", "Đơn hàng đã bị hủy – PC Retail"},
		{"order-returned", "PC Retail đã nhận hàng hoàn trả – PC Retail"},
	}

	for _, tc := range cases {
		got := resolveSubject(tc.templateID, nil)
		if got != tc.want {
			t.Errorf("resolveSubject(%q) = %q; want %q", tc.templateID, got, tc.want)
		}
	}
}

func TestResolveSubject_UnknownTemplateFallback(t *testing.T) {
	got := resolveSubject("unknown-template-xyz", nil)
	want := "Thông báo từ PC Retail"
	if got != want {
		t.Errorf("got %q; want %q", got, want)
	}
}

func TestResolveSubject_CustomVarOverrides(t *testing.T) {
	vars := map[string]any{"subject": "My Custom Subject"}
	got := resolveSubject("order-created", vars)
	want := "My Custom Subject"
	if got != want {
		t.Errorf("got %q; want %q", got, want)
	}
}

func TestResolveSubject_CustomVarNonStringIgnored(t *testing.T) {
	// subject var exists but is non-string — fmt.Sprintf("%v", v) still works
	vars := map[string]any{"subject": 42}
	got := resolveSubject("order-created", vars)
	if got != "42" {
		t.Errorf("expected fmt fallback \"42\", got %q", got)
	}
}
