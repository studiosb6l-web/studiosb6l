-- Staged prototype, not installed in production. Do not retain media or device details.
CREATE TABLE IF NOT EXISTS stems_local_trial_consumptions (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  consumed_at INTEGER NOT NULL CHECK(typeof(consumed_at)='integer' AND consumed_at>0),
  request_id TEXT NOT NULL CHECK(length(request_id)=36)
);
