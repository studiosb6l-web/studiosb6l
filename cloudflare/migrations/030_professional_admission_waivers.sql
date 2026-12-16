-- A professional entry waiver is not payment evidence and cannot grant a plan.
CREATE TABLE IF NOT EXISTS professional_admission_waivers(
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  granted_at INTEGER NOT NULL CHECK(typeof(granted_at)='integer' AND granted_at>0)
);
