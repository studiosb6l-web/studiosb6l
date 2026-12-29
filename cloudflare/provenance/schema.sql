-- Apply only to the dedicated isolated test database. Not a production migration.
CREATE TABLE IF NOT EXISTS provenance_seals (
  id TEXT PRIMARY KEY NOT NULL,
  isrc TEXT NOT NULL,
  title TEXT NOT NULL,
  hash_sha256 TEXT NOT NULL UNIQUE CHECK(length(hash_sha256)=64 AND hash_sha256 NOT GLOB '*[^0-9a-f]*'),
  manifest_json TEXT NOT NULL,
  signature TEXT NOT NULL,
  timestamp_receipt TEXT DEFAULT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS provenance_seals_isrc ON provenance_seals(isrc);

-- Separate production D1 only: the designated operator sets mode=live
-- after checking the binding and applying this schema, never to a test database.
CREATE TABLE IF NOT EXISTS provenance_environment (
  id INTEGER PRIMARY KEY CHECK(id=1),
  mode TEXT NOT NULL CHECK(mode IN ('test','live'))
);
