-- Additive, customer-only. Apply before enabling PASSWORD_RECOVERY_ENABLED.
CREATE TABLE IF NOT EXISTS customer_password_resets (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL CHECK(length(token_hash)=64),
  expires_at INTEGER NOT NULL
);
-- A password update and the invalidation of customer sessions and links must
-- succeed or fail together. Not used for owner/admin credential recovery.
CREATE TRIGGER IF NOT EXISTS customer_password_changed
AFTER UPDATE OF password_hash ON accounts
WHEN OLD.password_hash<>NEW.password_hash
  AND NEW.role IN ('artist','producer','promoter','venue','company','student','visitor')
BEGIN
  DELETE FROM sessions WHERE user_id=NEW.id;
  DELETE FROM customer_password_resets WHERE account_id=NEW.id;
END;
-- An old mailbox must not be able to reset the account after an email change.
CREATE TRIGGER IF NOT EXISTS customer_email_changed
AFTER UPDATE OF email ON accounts
WHEN OLD.email<>NEW.email
BEGIN
  DELETE FROM customer_password_resets WHERE account_id=NEW.id;
END;
