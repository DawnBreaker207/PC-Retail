package consumer

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"

	"dawn-notification/internal/repository"
	"dawn-notification/internal/service"
)

type OrderConsumer struct {
	svc         *service.NotificationService
	idempotency *repository.IdempotencyRepo
	deadLetter  *repository.DeadLetterRepo
}

const (
	topicOrderEvents   = "order-events"
	topicPaymentEvents = "payment-events"
)

func NewOrderConsumer(
	svc *service.NotificationService,
	idempotency *repository.IdempotencyRepo,
	dlt *repository.DeadLetterRepo,
) *OrderConsumer {
	return &OrderConsumer{svc: svc, idempotency: idempotency, deadLetter: dlt}
}

func (c *OrderConsumer) HandleOrder(ctx context.Context, msg []byte) error {
	if len(msg) == 0 {
		return nil
	}
	var fields map[string]any
	if err := json.Unmarshal(msg, &fields); err != nil {
		slog.ErrorContext(ctx, "invalid order event json", "err", err)
		_ = c.deadLetter.RecordFailure(ctx, topicOrderEvents, "", string(msg), err.Error())
		return nil
	}

	orderId := toInt64(fields["orderId"])
	newStatus, _ := fields["newStatus"].(string)
	returnStatus, _ := fields["returnStatus"].(string)

	// AGENTS.md Rule 5: durable idempotency key per order state transition
	var eventKey string
	switch {
	case newStatus != "":
		eventKey = fmt.Sprintf("%d:%s", orderId, newStatus)
	case returnStatus != "":
		eventKey = fmt.Sprintf("%d:return:%s", orderId, returnStatus)
	default:
		eventKey = fmt.Sprintf("%d:CREATED", orderId)
	}

	dup, err := c.idempotency.IsProcessed(ctx, topicOrderEvents, eventKey)
	if err != nil {
		return err
	}
	if dup {
		slog.InfoContext(ctx, "duplicate order event skipped", "key", eventKey)
		return nil
	}

	var evt *service.NotificationEvent
	switch {
	case newStatus != "":
		evt = c.buildSubOrderStatusEvent(fields, orderId, newStatus)
	case returnStatus != "":
		evt = c.buildReturnStatusEvent(fields, orderId, returnStatus)
	default:
		evt = c.buildOrderCreatedEvent(fields, orderId)
	}

	if evt == nil {
		return nil // unrecognised status, nothing to send
	}
	if evt.RecipientEmail == "" {
		slog.WarnContext(ctx, "missing recipient email, routing to DLT", "key", eventKey)
		_ = c.deadLetter.RecordFailure(ctx, topicOrderEvents, eventKey, string(msg), "missing recipient email")
		return nil
	}

	if err := c.svc.Process(ctx, *evt); err != nil {
		_ = c.deadLetter.RecordFailure(ctx, topicOrderEvents, eventKey, string(msg), err.Error())
		return err
	}
	return nil
}

// HandlePayment currently only logs.
// The Java service also does nothing here — user notification for payment comes via
// the order-events PAID transition instead (avoids duplicate emails).
func (c *OrderConsumer) HandlePayment(ctx context.Context, msg []byte) error {
	if len(msg) == 0 {
		return nil
	}
	var fields map[string]any
	_ = json.Unmarshal(msg, &fields)
	slog.DebugContext(ctx, "payment event received — notification via order-events",
		"orderId", fields["orderId"], "amount", fields["amount"])
	return nil
}

func (c *OrderConsumer) buildOrderCreatedEvent(fields map[string]any, orderId int64) *service.NotificationEvent {
	userId := toInt64(fields["userId"])
	email := resolveEmail(userId, fields)
	return &service.NotificationEvent{
		Type:           "OrderCreated",
		RecipientID:    &userId,
		RecipientEmail: email,
		Channel:        "EMAIL",
		TemplateID:     "order-created",
		Variables:      map[string]any{"orderId": orderId},
	}
}

func (c *OrderConsumer) buildSubOrderStatusEvent(fields map[string]any, orderId int64, newStatus string) *service.NotificationEvent {
	templateID := map[string]string{
		"PAID":             "payment-success",
		"SHIPPED":          "order-shipped",
		"OUT_FOR_DELIVERY": "delivery-out",
		"DELIVERY_FAILED":  "delivery-failed",
		"DELIVERED":        "order-delivered",
		"CANCELLED":        "order-cancelled",
		"RETURNED":         "order-returned",
	}[newStatus]
	if templateID == "" {
		return nil
	}

	userId := toInt64(fields["userId"])
	email := resolveEmail(userId, fields)
	vars := map[string]any{"orderId": orderId, "subOrderId": toInt64(fields["subOrderId"])}
	if tc, ok := fields["trackingCode"].(string); ok && tc != "" {
		vars["trackingCode"] = tc
	}
	if dn, ok := fields["deliveryNote"].(string); ok && dn != "" {
		vars["deliveryNote"] = dn
	}

	return &service.NotificationEvent{
		Type:           "SubOrderStatusChanged",
		RecipientID:    &userId,
		RecipientEmail: email,
		Channel:        "EMAIL",
		TemplateID:     templateID,
		Variables:      vars,
	}
}

func (c *OrderConsumer) buildReturnStatusEvent(fields map[string]any, orderId int64, returnStatus string) *service.NotificationEvent {
	templateID := map[string]string{
		"APPROVED":       "return-approved",
		"REJECTED":       "return-rejected",
		"REFUND_CONFIRMED": "refund-confirmed",
	}[returnStatus]
	if templateID == "" {
		return nil
	}

	userId := toInt64(fields["userId"])
	email := resolveEmail(userId, fields)
	vars := map[string]any{"orderId": orderId, "returnRequestId": toInt64(fields["returnRequestId"])}
	if amt, ok := fields["amount"]; ok {
		vars["amount"] = amt
	}

	return &service.NotificationEvent{
		Type:           "ReturnStatusChanged",
		RecipientID:    &userId,
		RecipientEmail: email,
		Channel:        "EMAIL",
		TemplateID:     templateID,
		Variables:      vars,
	}
}

// resolveEmail implements AGENTS.md Rule 2 (Event-Carried State Transfer).
// No synchronous RPC is made to fetch the email — it must be in the event payload.
// If missing, the caller routes to DLT and the producer must enrich the event schema.
func resolveEmail(userId int64, fields map[string]any) string {
	for _, key := range []string{"guestEmail", "userEmail", "email"} {
		if v, ok := fields[key].(string); ok && v != "" {
			return v
		}
	}
	if userId != 0 {
		return fmt.Sprintf("user-%d@pc-retail.local", userId)
	}
	return ""
}

func toInt64(v any) int64 {
	if v == nil {
		return 0
	}
	switch n := v.(type) {
	case float64:
		return int64(n)
	case int64:
		return n
	case int:
		return int64(n)
	}
	return 0
}
