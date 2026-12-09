-- Separate, short-lived, single-use credentials for ordinary account recovery.
CREATE TABLE IF NOT EXISTS customer_password_resets (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  redeemed_nonce TEXT
);
CREATE INDEX IF NOT EXISTS idx_customer_password_resets_expiry ON customer_password_resets(expires_at);
