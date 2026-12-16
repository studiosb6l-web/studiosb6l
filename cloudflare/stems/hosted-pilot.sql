-- Apply only to the isolated Mesa QA database. Never apply to production D1.
CREATE TABLE IF NOT EXISTS mesa_hosted_trial_previews (
 handle TEXT PRIMARY KEY NOT NULL CHECK(length(handle)=32),
 account_id TEXT NOT NULL CHECK(length(account_id)=36),
 operation_id TEXT NOT NULL CHECK(length(operation_id)=36),
 input_sha256 TEXT NOT NULL CHECK(length(input_sha256)=64),
 expires_at INTEGER NOT NULL,
 preview BLOB NOT NULL CHECK(length(preview) BETWEEN 46 AND 64044),
 UNIQUE(account_id,operation_id)
);
CREATE INDEX IF NOT EXISTS mesa_hosted_trial_expiry ON mesa_hosted_trial_previews(expires_at);
