package db

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func New(ctx context.Context, dsn string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("parse db dsn: %w", err)
	}
	cfg.MaxConns = 5
	cfg.MinConns = 2
	cfg.MaxConnLifetime = 30 * time.Minute
	cfg.MaxConnIdleTime = 5 * time.Minute
	cfg.HealthCheckPeriod = 1 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pool: %w", err)
	}
	if err = pool.Ping(ctx); err != nil {
		return nil, fmt.Errorf("ping db: %w", err)
	}
	return pool, nil
}

// Migrate creates all tables the Go service needs. Runs at startup before accepting traffic.
// Uses IF NOT EXISTS so it's safe to run on a DB that already has Flyway-created tables from
// the old Java service (Flyway uses flyway_schema_history_notification, golang-migrate is not used).
func Migrate(ctx context.Context, pool *pgxpool.Pool) error {
	stmts := []string{
		// From Java Flyway V1 — idempotent re-creation
		`CREATE TABLE IF NOT EXISTS notification_records (
			id            BIGSERIAL    PRIMARY KEY,
			recipient_id  BIGINT,
			channel       VARCHAR(20)  NOT NULL,
			template_id   VARCHAR(100),
			variables     JSONB,
			status        VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
			error_message TEXT,
			created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
			sent_at       TIMESTAMPTZ
		)`,
		`CREATE INDEX IF NOT EXISTS idx_notif_recipient_created ON notification_records (recipient_id, created_at DESC)`,
		`CREATE INDEX IF NOT EXISTS idx_notif_status ON notification_records (status) WHERE status = 'FAILED'`,

		// AGENTS.md Rule 5: durable idempotency store.
		// In-memory ConcurrentHashMap (Java original) violates Rule 5 — it disappears on pod restart.
		// This table persists across restarts and works correctly with multiple replicas.
		`CREATE TABLE IF NOT EXISTS processed_events (
			topic       VARCHAR(100) NOT NULL,
			event_key   VARCHAR(255) NOT NULL,
			created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
			PRIMARY KEY (topic, event_key)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_processed_events_at ON processed_events (created_at)`,

		// AGENTS.md Rule 1: each service DB must independently include its own infra tables.
		`CREATE TABLE IF NOT EXISTS dead_letter_records (
			id                BIGSERIAL    PRIMARY KEY,
			topic             VARCHAR(255) NOT NULL,
			message_key       VARCHAR(255),
			payload           TEXT         NOT NULL,
			exception_message TEXT,
			status            VARCHAR(50)  NOT NULL DEFAULT 'PENDING_REVIEW',
			created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
			replayed_at       TIMESTAMPTZ
		)`,
		`CREATE INDEX IF NOT EXISTS idx_dlt_status_created ON dead_letter_records (status, created_at DESC)`,

		`CREATE TABLE IF NOT EXISTS outbox_events (
			id             BIGSERIAL   PRIMARY KEY,
			topic          VARCHAR(80) NOT NULL,
			aggregate_type VARCHAR(40) NOT NULL,
			aggregate_id   BIGINT      NOT NULL,
			event_type     VARCHAR(80) NOT NULL,
			payload        JSONB       NOT NULL,
			created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
			published_at   TIMESTAMPTZ,
			attempts       INT         NOT NULL DEFAULT 0
		)`,
		`CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events (created_at ASC) WHERE published_at IS NULL`,

		`CREATE TABLE IF NOT EXISTS audit_logs (
			id            BIGSERIAL    PRIMARY KEY,
			actor_id      BIGINT,
			actor_role    VARCHAR(30),
			action        VARCHAR(20)  NOT NULL,
			entity_type   VARCHAR(100) NOT NULL,
			entity_id     BIGINT,
			old_value     JSONB,
			new_value     JSONB,
			ip_address    VARCHAR(45),
			tier          SMALLINT     NOT NULL DEFAULT 2,
			status        VARCHAR(10)  NOT NULL DEFAULT 'SUCCESS',
			error_message TEXT,
			created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
		)`,
	}

	for _, sql := range stmts {
		if _, err := pool.Exec(ctx, sql); err != nil {
			return fmt.Errorf("migrate: %w", err)
		}
	}
	return nil
}
