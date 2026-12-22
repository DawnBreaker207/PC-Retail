package consumer

import (
	"context"
	"log/slog"
	"time"

	"github.com/segmentio/kafka-go"
)

// StartConsumer runs a Kafka consumer loop in the calling goroutine.
// It respects ctx cancellation for graceful shutdown.
// Message handling errors are logged but do not stop the loop —
// the DLT is recorded inside the handler before returning the error.
func StartConsumer(ctx context.Context, brokers []string, topic, groupID string, handler func(ctx context.Context, msg []byte) error) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:        brokers,
		Topic:          topic,
		GroupID:        groupID,
		MinBytes:       1,
		MaxBytes:       1 << 20, // 1 MB
		MaxWait:        500 * time.Millisecond,
		StartOffset:    kafka.FirstOffset,
		CommitInterval: time.Second,
	})
	defer r.Close()

	slog.Info("kafka consumer started", "topic", topic, "groupId", groupID)

	for {
		m, err := r.ReadMessage(ctx)
		if err != nil {
			if ctx.Err() != nil {
				slog.Info("kafka consumer stopped", "topic", topic)
				return
			}
			slog.Error("kafka read error", "topic", topic, "err", err)
			time.Sleep(2 * time.Second)
			continue
		}

		if err := handler(ctx, m.Value); err != nil {
			// Handler is responsible for writing to DLT before returning error.
			// Log here as a last resort; the loop continues.
			slog.Error("message handler error", "topic", topic, "offset", m.Offset, "err", err)
		}
	}
}
