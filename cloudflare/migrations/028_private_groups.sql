-- Additive, isolated from direct messaging. Apply only to an authorized environment.
CREATE TABLE IF NOT EXISTS private_groups (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES accounts(id),
 title TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('classes','teachers','professionals')),
 created_at INTEGER NOT NULL, closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS private_groups_owner_idx ON private_groups(owner_id, closed_at);
CREATE TABLE IF NOT EXISTS private_group_participants (
 group_id TEXT NOT NULL REFERENCES private_groups(id), account_id TEXT NOT NULL REFERENCES accounts(id),
 status TEXT NOT NULL CHECK(status IN ('pending','active','declined','left')),
 invited_at INTEGER NOT NULL, start_seq INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(group_id,account_id)
);
CREATE INDEX IF NOT EXISTS private_group_participants_account ON private_group_participants(account_id,status);
CREATE TABLE IF NOT EXISTS private_group_posts (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL REFERENCES private_groups(id),
 author_id TEXT NOT NULL REFERENCES accounts(id), body TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS private_group_posts_group ON private_group_posts(group_id,seq);
CREATE TABLE IF NOT EXISTS private_group_reports (
 post_seq INTEGER NOT NULL REFERENCES private_group_posts(seq), reporter_id TEXT NOT NULL REFERENCES accounts(id),
 reason TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(post_seq,reporter_id)
);
CREATE TABLE IF NOT EXISTS private_group_usage (scope TEXT PRIMARY KEY, used INTEGER NOT NULL);
