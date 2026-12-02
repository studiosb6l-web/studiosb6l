-- Amounts in EUR cents. Credits must originate from verified server-side
-- payment reconciliation. This migration alone does not enable billing.
CREATE TABLE IF NOT EXISTS storage_prepaid_ledger (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL,
 amount_cents INTEGER NOT NULL CHECK(amount_cents BETWEEN -1000000000 AND 1000000000 AND amount_cents <> 0),
 kind TEXT NOT NULL CHECK(kind IN ('credit','consume','refund','release')),
 source_ref TEXT NOT NULL UNIQUE,
 created_at INTEGER NOT NULL,
 CHECK((kind IN ('credit','release') AND amount_cents > 0) OR (kind IN ('consume','refund') AND amount_cents < 0))
);
CREATE INDEX IF NOT EXISTS storage_prepaid_account ON storage_prepaid_ledger(account_id);
CREATE TRIGGER IF NOT EXISTS storage_prepaid_balance_guard BEFORE INSERT ON storage_prepaid_ledger
BEGIN
 SELECT CASE WHEN NEW.amount_cents + (SELECT COALESCE(SUM(amount_cents),0) FROM storage_prepaid_ledger WHERE account_id=NEW.account_id)<0 THEN RAISE(ABORT,'insufficient prepaid balance') END;
END;
CREATE TRIGGER IF NOT EXISTS storage_prepaid_no_update BEFORE UPDATE ON storage_prepaid_ledger BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER IF NOT EXISTS storage_prepaid_no_delete BEFORE DELETE ON storage_prepaid_ledger BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE VIEW IF NOT EXISTS storage_prepaid_balances AS SELECT account_id,SUM(amount_cents) AS balance_cents FROM storage_prepaid_ledger GROUP BY account_id;
