-- Extend trusted roles without changing existing identities or credentials.
-- Apply as one atomic D1 import after exact-schema, foreign-key action and recovery checks.
PRAGMA defer_foreign_keys = ON;
CREATE TABLE accounts_visitor_v1 (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('artist','producer','promoter','venue','company','student','visitor','owner')),
  password_hash TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
  disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)),
  created_at INTEGER NOT NULL
);
INSERT INTO accounts_visitor_v1 SELECT * FROM accounts;
DROP TABLE accounts;
ALTER TABLE accounts_visitor_v1 RENAME TO accounts;
CREATE INDEX IF NOT EXISTS idx_accounts_role ON accounts(role);
CREATE TABLE sessions_visitor_v1 (
  token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash)=64),
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('artist','producer','promoter','venue','company','student','visitor','owner')),
  verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
  mfa_verified INTEGER NOT NULL DEFAULT 0 CHECK(mfa_verified IN (0,1)),
  disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)),
  expires_at INTEGER NOT NULL
);
INSERT INTO sessions_visitor_v1 SELECT * FROM sessions;
DROP TABLE sessions;
ALTER TABLE sessions_visitor_v1 RENAME TO sessions;
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
-- Assert actual referential integrity before clearing SQLite's deferred DROP counter.
-- Foreign key enforcement remains enabled; do not use defer=OFF as a check.
CREATE TABLE _visitor_fk_assert (violations INTEGER CHECK(violations=0));
INSERT INTO _visitor_fk_assert SELECT COUNT(*) FROM pragma_foreign_key_check;
DROP TABLE _visitor_fk_assert;
PRAGMA defer_foreign_keys = OFF;
