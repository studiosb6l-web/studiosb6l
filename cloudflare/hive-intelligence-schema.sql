-- Apply only after backup and verified D1 quota provisioning.
CREATE TABLE IF NOT EXISTS hive_intelligence_outcomes (
 id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 128),
 agent TEXT NOT NULL CHECK(agent IN ('opportunities','artists','business','education','dance','film','news','language','matching','security','finance','delivery','growth','events','seo','performance')),
 observed_at INTEGER NOT NULL CHECK(observed_at >= 0),
 success INTEGER NOT NULL CHECK(success IN (0,1))
);
CREATE INDEX IF NOT EXISTS hive_intelligence_outcomes_time ON hive_intelligence_outcomes(observed_at);

-- Match range and ordering so LIMIT also bounds scanning for equal timestamps.
CREATE INDEX IF NOT EXISTS hive_intelligence_outcomes_recent ON hive_intelligence_outcomes(observed_at DESC,id);
