-- Optional organic acquisition only. Apply after storage and D1 quota review.
CREATE TABLE IF NOT EXISTS visitor_invites (
 inviter_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id),
 token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64),
 issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 revoked_at INTEGER,
 CHECK(expires_at>issued_at)
);
CREATE TABLE IF NOT EXISTS visitor_referrals (
 invitee_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id),
 inviter_id TEXT NOT NULL REFERENCES accounts(id),
 token_hash TEXT NOT NULL CHECK(length(token_hash)=64),
 entered_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 confirmed_at INTEGER,
 CHECK(invitee_id<>inviter_id),
 CHECK(expires_at>entered_at)
);
CREATE INDEX IF NOT EXISTS visitor_referrals_by_inviter ON visitor_referrals(inviter_id,confirmed_at,expires_at);
