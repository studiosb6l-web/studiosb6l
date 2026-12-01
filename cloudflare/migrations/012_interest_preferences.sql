-- Apply through the reviewed production migration process only.
CREATE TABLE IF NOT EXISTS account_interest_preferences (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 preferences_json TEXT NOT NULL CHECK(length(preferences_json)<=16000),
 updated_at INTEGER NOT NULL
);
-- Apply only through reviewed migrations. Editorial learning, not advertising.
CREATE TABLE IF NOT EXISTS account_interest_learning (
 account_id TEXT NOT NULL REFERENCES account_interest_preferences(account_id) ON DELETE CASCADE,
 topic TEXT NOT NULL CHECK(length(topic) BETWEEN 1 AND 100),
 weight REAL NOT NULL DEFAULT 0 CHECK(weight BETWEEN -1 AND 1),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(account_id,topic)
);
-- Shared bounded mutation budget; does not enable any scheduled research.
CREATE TABLE IF NOT EXISTS interest_write_budget (
 day TEXT PRIMARY KEY NOT NULL,
 used INTEGER NOT NULL CHECK(used BETWEEN 1 AND 100)
);
