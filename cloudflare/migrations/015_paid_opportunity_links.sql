-- Additive, empty private table. Import verified destination rows privately into the existing D1.
CREATE TABLE IF NOT EXISTS paid_opportunity_links (
 id TEXT PRIMARY KEY NOT NULL,
 source_url TEXT NOT NULL,
 source_origin TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
