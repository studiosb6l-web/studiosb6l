-- Optional private D1 table. No release migration runs this file.
-- Load trusted editorial content through an authorized private import only.
CREATE TABLE IF NOT EXISTS member_opportunity_details (
 id TEXT PRIMARY KEY NOT NULL,
 detail TEXT NOT NULL CHECK(length(detail) BETWEEN 1 AND 6000),
 source_url TEXT CHECK(length(source_url)<=1000),
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
 expires_at INTEGER NOT NULL
);
