-- Additive, intentionally independent of accounts and sessions.
CREATE TABLE IF NOT EXISTS owner_action_counts (
  day TEXT PRIMARY KEY NOT NULL,
  pages INTEGER NOT NULL DEFAULT 0 CHECK(pages >= 0),
  windows INTEGER NOT NULL DEFAULT 0 CHECK(windows >= 0),
  searches INTEGER NOT NULL DEFAULT 0 CHECK(searches >= 0)
) WITHOUT ROWID;
