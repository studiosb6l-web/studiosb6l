-- Apply only after reviewed schema compatibility, quota and recovery checks.
CREATE TABLE IF NOT EXISTS artist_track_reservations (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 20000000), state TEXT NOT NULL CHECK(state IN ('pending','stored','deleting')), created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS artist_track_reservations_account ON artist_track_reservations(account_id);
CREATE TABLE IF NOT EXISTS artist_track_operation_budget (day INTEGER PRIMARY KEY, attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 100));
