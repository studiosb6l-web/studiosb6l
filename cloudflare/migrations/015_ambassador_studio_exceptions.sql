-- Optional studio-only grants pinned to a single existing invitation.
-- A pending invitation is never sufficient for access.
CREATE TABLE IF NOT EXISTS ambassador_studio_exceptions (
  invite_id TEXT PRIMARY KEY NOT NULL REFERENCES ambassador_invites(id),
  granted_at INTEGER NOT NULL,
  revoked_at INTEGER
);
