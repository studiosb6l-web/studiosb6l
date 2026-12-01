-- Apply only through reviewed migrations. Editorial learning, not advertising.
CREATE TABLE IF NOT EXISTS account_interest_learning (
 account_id TEXT NOT NULL REFERENCES account_interest_preferences(account_id) ON DELETE CASCADE,
 topic TEXT NOT NULL CHECK(length(topic) BETWEEN 1 AND 100),
 weight REAL NOT NULL DEFAULT 0 CHECK(weight BETWEEN -1 AND 1),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(account_id,topic)
);
