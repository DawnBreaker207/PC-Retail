package consumer

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"

	"dawn-notification/internal/repository"
	"dawn-notification/internal/service"
)

type NotificationConsumer struct {
	svc           *service.NotificationService
	idempotency   *repository.IdempotencyRepo
	deadLetter    *repository.DeadLetterRepo
}

const topicNotificationEvents = "notification-events"

func NewNotificationConsumer(
	svc *service.NotificationService,
	idempotency *repository.IdempotencyRepo,
	dlt *repository.DeadLetterRepo,
) *NotificationConsumer {
	return &NotificationConsumer{svc: svc, idempotency: idempotency, deadLetter: dlt}
}

func (c *NotificationConsumer) Handle(ctx context.Context, msg []byte) error {
	var event service.NotificationEvent
	if err := json.Unmarshal(msg, &event); err != nil {
		slog.ErrorContext(ctx, "invalid notification event json", "err", err)
		_ = c.deadLetter.RecordFailure(ctx, topicNotificationEvents, "", string(msg), err.Error())
		return nil // non-retryable parse error; ack and move on
	}

	// AGENTS.md Rule 5: check durable idempotency store before processing.
	// Key uses type+recipientId+templateId — same event re-delivered must not send duplicate email.
	eventKey := fmt.Sprintf("%s:%v:%s", event.Type, event.RecipientID, event.TemplateID)
	dup, err := c.idempotency.IsProcessed(ctx, topicNotificationEvents, eventKey)
	if err != nil {
		slog.ErrorContext(ctx, "idempotency check failed", "err", err)
		// Don't process if we can't verify — better to miss one than to send duplicates for financial events
		return err
	}
	if dup {
		slog.InfoContext(ctx, "duplicate notification event skipped", "key", eventKey)
		return nil
	}

	if err := c.svc.Process(ctx, event); err != nil {
		_ = c.deadLetter.RecordFailure(ctx, topicNotificationEvents, eventKey, string(msg), err.Error())
		return err
	}
	return nil
}
