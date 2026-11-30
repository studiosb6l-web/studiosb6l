-- Draft internal security audit schema. No raw IPs, credentials or message bodies.
CREATE TABLE IF NOT EXISTS hive_shield_incidents (
 id TEXT PRIMARY KEY,
 event_type TEXT NOT NULL CHECK(event_type IN ('rate_limit','confirmed_attack','session_compromise','decoy_signal','commercial_review')),
 action TEXT NOT NULL CHECK(action IN ('review','throttle','deny_request','revoke_session','restrict_business_features')),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','resolved','dismissed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hive_shield_incidents_status ON hive_shield_incidents(status,created_at);
CREATE INDEX IF NOT EXISTS hive_shield_incidents_expiry ON hive_shield_incidents(expires_at);
CREATE TABLE IF NOT EXISTS hive_shield_partners (
 business_id TEXT PRIMARY KEY,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','revoked')),
 approved_by TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(status <> 'approved' OR approved_by IS NOT NULL)
);
