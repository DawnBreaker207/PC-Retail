-- dawn-auth: users projection table for auth service
-- Auth service maintains a denormalized user profile to issue JWT claims
-- without synchronous calls to dawn-user during authentication.

CREATE TABLE IF NOT EXISTS users
(
    id            BIGSERIAL    PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(255) NOT NULL,
    phone         VARCHAR(20),
    system_role   VARCHAR(20)  NOT NULL DEFAULT 'CUSTOMER' CHECK (system_role IN ('CUSTOMER', 'STAFF', 'ADMIN')),
    status        VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    addresses     JSONB        NOT NULL DEFAULT '[]',
    guest_email   VARCHAR(255),
    guest_phone   VARCHAR(20),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (system_role);
