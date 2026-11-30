-- Apply through the reviewed production migration process only.
CREATE TABLE IF NOT EXISTS account_interest_preferences (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 preferences_json TEXT NOT NULL CHECK(length(preferences_json)<=16000),
 updated_at INTEGER NOT NULL
);
