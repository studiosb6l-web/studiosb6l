-- Private application destinations. Never export these rows to public feeds.
CREATE TABLE IF NOT EXISTS opportunity_application_links (
  id TEXT PRIMARY KEY NOT NULL,
  destination TEXT NOT NULL CHECK(length(destination) BETWEEN 12 AND 1400),
  expires_at INTEGER NOT NULL
);
