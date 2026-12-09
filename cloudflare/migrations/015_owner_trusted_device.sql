-- Operator-created grants only. No public issuance, no default grants.
CREATE TABLE IF NOT EXISTS owner_device_restore (
  grant_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_nonce TEXT UNIQUE,
  CHECK(expires_at > created_at AND expires_at <= created_at + 900000)
);
CREATE TABLE IF NOT EXISTS owner_device (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  phone_tag TEXT NOT NULL,
  device_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);
