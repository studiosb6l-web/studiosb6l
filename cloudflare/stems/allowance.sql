-- Deliberately separate from rx_export_quota / media_use_receipts.
CREATE TABLE IF NOT EXISTS stems_use_receipts (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36),
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL CHECK(period_end > period_start),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(account_id,operation_id)
);
CREATE INDEX IF NOT EXISTS stems_use_period ON stems_use_receipts(account_id,period_start);

-- Do not allow one successful separation receipt to authorize unrelated audio.
-- A pending marker only lasts 15 minutes; the Worker releases explicit failures.
CREATE TABLE IF NOT EXISTS stems_separation_runs (
  account_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  lease TEXT NOT NULL,
  pending_until INTEGER NOT NULL,
  completed_at INTEGER,
  PRIMARY KEY(account_id,operation_id),
  FOREIGN KEY(account_id,operation_id) REFERENCES stems_use_receipts(account_id,operation_id)
);

-- Browser mode only: a monthly quota/idempotency receipt, never media metadata.
-- No exact processing time, names, extensions, uploads, results or download rows.
CREATE TABLE IF NOT EXISTS stems_browser_receipts (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  operation_id TEXT NOT NULL CHECK(length(operation_id)=36),
  period_start INTEGER NOT NULL,
  PRIMARY KEY(account_id,operation_id)
);
CREATE INDEX IF NOT EXISTS stems_browser_use_period ON stems_browser_receipts(account_id,period_start);
CREATE INDEX IF NOT EXISTS stems_browser_retirement ON stems_browser_receipts(period_start);
