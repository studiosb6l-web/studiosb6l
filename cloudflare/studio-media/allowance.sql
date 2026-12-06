CREATE TABLE IF NOT EXISTS rx_export_quota (
  account_id TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL,
  used INTEGER NOT NULL CHECK (used BETWEEN 1 AND 10),
  PRIMARY KEY (account_id, period_start),
  CHECK (period_end > period_start)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS media_use_receipts (
  account_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL,
  action TEXT NOT NULL,
  format TEXT NOT NULL,
  PRIMARY KEY (account_id, operation_id),
  CHECK (period_end > period_start),
  CHECK (length(operation_id) = 36),
  CHECK ((action = 'rx' AND format IN ('mp3', 'wav')) OR (action = 'studio_finalize' AND format = 'wav'))
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS media_use_receipts_expiry ON media_use_receipts(period_end);

CREATE TRIGGER IF NOT EXISTS media_use_receipts_count AFTER INSERT ON media_use_receipts
BEGIN
  INSERT INTO rx_export_quota(account_id, period_start, period_end, used)
  VALUES (NEW.account_id, NEW.period_start, NEW.period_end, 1)
  ON CONFLICT(account_id, period_start) DO UPDATE SET used = used + 1;
END;
