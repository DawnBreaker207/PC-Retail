package repository

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"
)

type DeadLetterRepo struct {
	pool *pgxpool.Pool
}

func NewDeadLetterRepo(pool *pgxpool.Pool) *DeadLetterRepo {
	return &DeadLetterRepo{pool: pool}
}

func (r *DeadLetterRepo) RecordFailure(ctx context.Context, topic, messageKey, payload, errMsg string) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO dead_letter_records (topic, message_key, payload, exception_message)
		 VALUES ($1, $2, $3, $4)`,
		topic, messageKey, payload, errMsg,
	)
	return err
}
