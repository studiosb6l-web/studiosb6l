-- Each account has at most one open Checkout reservation across both intervals.
CREATE TABLE IF NOT EXISTS stripe_subscription_checkouts (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  attempt_id TEXT NOT NULL UNIQUE,
  interval TEXT NOT NULL CHECK(interval IN ('month','year')),
  price_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  checkout_id TEXT UNIQUE,
  provider_subscription_id TEXT UNIQUE
);
