-- Keep the existing subscriptions as a recovery snapshot during the change.
ALTER TABLE paid_subscription_entitlements RENAME TO paid_subscription_entitlements_before_institutional;

CREATE TABLE paid_subscription_entitlements (
 account_id TEXT PRIMARY KEY REFERENCES accounts(id),
 provider_subscription_id TEXT NOT NULL UNIQUE,
 plan TEXT NOT NULL CHECK(plan IN ('PRO','MASTER_PRO','PRO_BUSINESS','INSTITUTIONAL_PREMIUM')),
 verified_at INTEGER NOT NULL,
 paid_until INTEGER NOT NULL CHECK(paid_until>verified_at),
 revoked_at INTEGER
);

INSERT INTO paid_subscription_entitlements(account_id,provider_subscription_id,plan,verified_at,paid_until,revoked_at)
SELECT account_id,provider_subscription_id,plan,verified_at,paid_until,revoked_at
FROM paid_subscription_entitlements_before_institutional;
