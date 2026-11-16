-- dawn-notification: infrastructure tables (Rule 1 — each service owns its own infra tables)

CREATE TABLE IF NOT EXISTS audit_logs
(
    id            BIGSERIAL    PRIMARY KEY,
    actor_id      BIGINT,
    actor_role    VARCHAR(30),
    action        VARCHAR(20)  NOT NULL CHECK (action IN (
                      'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT',
                      'IMPORT_STOCK', 'TRANSITION_ORDER')),
    entity_type   VARCHAR(100) NOT NULL,
    entity_id     BIGINT,
    old_value     JSONB,
    new_value     JSONB,
    ip_address    VARCHAR(45),
    tier          SMALLINT     NOT NULL DEFAULT 2,
    status        VARCHAR(10)  NOT NULL DEFAULT 'SUCCESS' CHECK (status IN ('SUCCESS', 'FAILED')),
    error_message TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity     ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor      ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_logs (created_at);

CREATE TABLE IF NOT EXISTS outbox_events
(
    id             BIGSERIAL   PRIMARY KEY,
    topic          VARCHAR(80) NOT NULL,
    aggregate_type VARCHAR(40) NOT NULL,
    aggregate_id   BIGINT      NOT NULL,
    event_type     VARCHAR(80) NOT NULL,
    payload        JSONB       NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at   TIMESTAMPTZ,
    attempts       INT         NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events (created_at ASC) WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS dead_letter_records
(
    id                BIGSERIAL    PRIMARY KEY,
    topic             VARCHAR(255) NOT NULL,
    message_key       VARCHAR(255),
    payload           TEXT         NOT NULL,
    exception_message TEXT,
    status            VARCHAR(50)  NOT NULL DEFAULT 'PENDING_REVIEW',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    replayed_at       TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_dlt_status_created ON dead_letter_records (status, created_at DESC);
