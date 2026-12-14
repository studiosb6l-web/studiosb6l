-- Additive: verified paid plans remain in the billing ledger, not this table.
-- New Visitor registrations get one no-card trial; existing accounts are not backfilled.
CREATE TABLE IF NOT EXISTS stems_trial_accounts (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 display_name TEXT CHECK(display_name IS NULL OR length(display_name) BETWEEN 2 AND 120),
 trial_credits INTEGER NOT NULL DEFAULT 1 CHECK(trial_credits IN (0,1)),
 trial_used_at TEXT DEFAULT NULL,
 lease TEXT DEFAULT NULL,
 lease_until INTEGER DEFAULT NULL,
 preview_handle TEXT DEFAULT NULL,
 CHECK((lease IS NULL) = (lease_until IS NULL)),
 CHECK((trial_credits=1 AND trial_used_at IS NULL AND preview_handle IS NULL) OR
       (trial_credits=0 AND trial_used_at IS NOT NULL AND preview_handle IS NOT NULL AND lease IS NULL))
);
CREATE TRIGGER IF NOT EXISTS stems_trial_enroll_new_visitor
AFTER INSERT ON accounts
WHEN NEW.role='visitor'
BEGIN
 INSERT INTO stems_trial_accounts(account_id) VALUES(NEW.id);
END;
