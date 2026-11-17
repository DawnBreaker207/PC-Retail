package repository

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

type IdempotencyRepo struct {
	pool *pgxpool.Pool
}

func NewIdempotencyRepo(pool *pgxpool.Pool) *IdempotencyRepo {
	return &IdempotencyRepo{pool: pool}
}

// IsProcessed attempts to claim the (topic, eventKey) slot.
// Returns true (already processed) if another row with the same key exists.
//
// AGENTS.md Rule 5: idempotency MUST be backed by durable storage.
// The Java original used ConcurrentHashMap which is wiped on pod restart and
// fails across multiple replicas — both are Rule 5 violations.
// INSERT ... ON CONFLICT DO NOTHING is atomic and correct under concurrent consumers.
func (r *IdempotencyRepo) IsProcessed(ctx context.Context, topic, eventKey string) (bool, error) {
	tag, err := r.pool.Exec(ctx,
		`INSERT INTO processed_events (topic, event_key) VALUES ($1, $2) ON CONFLICT (topic, event_key) DO NOTHING`,
		topic, eventKey,
	)
	if err != nil {
		return false, fmt.Errorf("idempotency check: %w", err)
	}
	// 0 rows inserted → conflict → already processed
	return tag.RowsAffected() == 0, nil
}
