CREATE TABLE IF NOT EXISTS abuse_review_cases (
  id TEXT PRIMARY KEY NOT NULL,
  reference TEXT NOT NULL CHECK(length(reference) BETWEEN 8 AND 85),
  classification TEXT NOT NULL CHECK(classification IN ('refund_request','confirmed_refund','dispute','suspected_abuse')),
  decision TEXT NOT NULL CHECK(decision IN ('pending','no_action','monitor','escalate')),
  reviewed_at INTEGER NOT NULL CHECK(reviewed_at > 0),
  UNIQUE(reference, classification, decision)
);
CREATE INDEX IF NOT EXISTS abuse_review_recent ON abuse_review_cases(reviewed_at DESC, id);
