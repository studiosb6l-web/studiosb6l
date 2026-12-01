-- Staged schema. Apply only to an approved isolated test database first.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS stripe_music_orders (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id),
 attempt TEXT NOT NULL,
 fingerprint TEXT NOT NULL,
 cart_json TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>0),
 currency TEXT NOT NULL CHECK(currency='eur'),
 livemode INTEGER NOT NULL CHECK(livemode IN (0,1)),
 created_at INTEGER NOT NULL,
 session_id TEXT UNIQUE,
 payment_intent_id TEXT UNIQUE,
 paid_at INTEGER,
 revoked_at INTEGER,
 UNIQUE(account_id,attempt,livemode)
);
CREATE INDEX IF NOT EXISTS stripe_music_orders_history ON stripe_music_orders(account_id,livemode,created_at DESC,id);
CREATE TABLE IF NOT EXISTS stripe_music_events (
 event_id TEXT PRIMARY KEY,
 order_id TEXT REFERENCES stripe_music_orders(id),
 received_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS stripe_music_payment_blocks (
 payment_intent_id TEXT PRIMARY KEY,
 blocked_at INTEGER NOT NULL
);
