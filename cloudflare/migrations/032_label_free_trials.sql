-- Separate trial credit; existing paid subscriptions and quotas are untouched.
CREATE TABLE IF NOT EXISTS label_free_trials (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  reserved_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  CHECK (expires_at > reserved_at),
  CHECK (consumed_at IS NULL OR (consumed_at >= reserved_at AND consumed_at < expires_at))
);
