package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type NotificationRecord struct {
	ID           int64
	RecipientID  *int64
	Channel      string
	TemplateID   *string
	Variables    *string
	Status       string
	ErrorMessage *string
	CreatedAt    time.Time
	SentAt       *time.Time
}

type NotificationRepo struct {
	pool *pgxpool.Pool
}

func NewNotificationRepo(pool *pgxpool.Pool) *NotificationRepo {
	return &NotificationRepo{pool: pool}
}

// InsertPending writes a PENDING record and returns its id.
// AGENTS.md Rule 3: this is the ONLY database operation in this transaction step.
// SMTP dispatch happens after this commit, never inside the same transaction.
func (r *NotificationRepo) InsertPending(ctx context.Context, recipientID *int64, channel, templateID, variablesJSON string) (int64, error) {
	var id int64
	err := r.pool.QueryRow(ctx,
		`INSERT INTO notification_records (recipient_id, channel, template_id, variables, status, created_at)
		 VALUES ($1, $2, $3, $4::jsonb, 'PENDING', now())
		 RETURNING id`,
		recipientID, channel, templateID, variablesJSON,
	).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("insert pending: %w", err)
	}
	return id, nil
}

func (r *NotificationRepo) MarkSent(ctx context.Context, id int64) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE notification_records SET status='SENT', sent_at=now(), error_message=NULL WHERE id=$1`,
		id,
	)
	return err
}

func (r *NotificationRepo) MarkFailed(ctx context.Context, id int64, errMsg string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE notification_records SET status='FAILED', error_message=$2 WHERE id=$1`,
		id, errMsg,
	)
	return err
}

func (r *NotificationRepo) ListByRecipient(ctx context.Context, recipientID int64, offset, limit int) ([]NotificationRecord, int64, error) {
	var total int64
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM notification_records WHERE recipient_id=$1`,
		recipientID,
	).Scan(&total)
	if err != nil {
		return nil, 0, fmt.Errorf("count by recipient: %w", err)
	}

	rows, err := r.pool.Query(ctx,
		`SELECT id, recipient_id, channel, template_id, variables::text, status, error_message, created_at, sent_at
		 FROM notification_records
		 WHERE recipient_id=$1
		 ORDER BY created_at DESC
		 LIMIT $2 OFFSET $3`,
		recipientID, limit, offset,
	)
	if err != nil {
		return nil, 0, fmt.Errorf("list by recipient: %w", err)
	}
	defer rows.Close()

	var records []NotificationRecord
	for rows.Next() {
		var rec NotificationRecord
		if err := rows.Scan(&rec.ID, &rec.RecipientID, &rec.Channel, &rec.TemplateID,
			&rec.Variables, &rec.Status, &rec.ErrorMessage, &rec.CreatedAt, &rec.SentAt); err != nil {
			return nil, 0, err
		}
		records = append(records, rec)
	}
	return records, total, rows.Err()
}

func (r *NotificationRepo) CountTotal(ctx context.Context) (int64, error) {
	var n int64
	err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM notification_records`).Scan(&n)
	return n, err
}

func (r *NotificationRepo) CountFailed(ctx context.Context) (int64, error) {
	var n int64
	err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM notification_records WHERE status='FAILED'`).Scan(&n)
	return n, err
}

func (r *NotificationRepo) FindFailedForRetry(ctx context.Context, limit int) ([]NotificationRecord, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT id, recipient_id, channel, template_id, variables::text, status, error_message, created_at, sent_at
		 FROM notification_records
		 WHERE status='FAILED' AND created_at > now() - interval '24 hours'
		 ORDER BY created_at ASC
		 LIMIT $1`,
		limit,
	)
	if err != nil {
		return nil, fmt.Errorf("find failed: %w", err)
	}
	defer rows.Close()

	var records []NotificationRecord
	for rows.Next() {
		var rec NotificationRecord
		if err := rows.Scan(&rec.ID, &rec.RecipientID, &rec.Channel, &rec.TemplateID,
			&rec.Variables, &rec.Status, &rec.ErrorMessage, &rec.CreatedAt, &rec.SentAt); err != nil {
			return nil, err
		}
		records = append(records, rec)
	}
	return records, rows.Err()
}
