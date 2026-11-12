-- Track which users have been notified about abandoned carts (avoid spam)
CREATE TABLE IF NOT EXISTS cart_abandon_notifications (
    user_id     BIGINT PRIMARY KEY,
    notified_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
