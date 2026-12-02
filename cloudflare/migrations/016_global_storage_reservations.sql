-- Apply only after inventory reconciliation and migration review.
CREATE TABLE IF NOT EXISTS global_storage_reservations (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL,
 tier TEXT NOT NULL CHECK(tier IN ('free','paid','other')),
 bytes INTEGER NOT NULL CHECK(bytes > 0 AND bytes <= 9000000000),
 state TEXT NOT NULL CHECK(state IN ('pending','stored','deleting')),
 created_at INTEGER NOT NULL,
 payment_ref TEXT UNIQUE,
 CHECK(tier <> 'paid' OR payment_ref IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS global_storage_tier_idx ON global_storage_reservations(tier);
CREATE TRIGGER IF NOT EXISTS global_storage_insert_guard BEFORE INSERT ON global_storage_reservations
BEGIN
 SELECT CASE WHEN NEW.bytes + (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations)>9000000000 THEN RAISE(ABORT,'global storage ceiling') END;
 SELECT CASE WHEN NEW.tier='free' AND NEW.bytes + (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations WHERE tier='free')>5000000000 THEN RAISE(ABORT,'free storage ceiling') END;
 SELECT CASE WHEN NEW.tier='paid' AND NEW.bytes + (SELECT COALESCE(SUM(bytes),0) FROM global_storage_reservations WHERE tier='paid')>4000000000 THEN RAISE(ABORT,'paid storage ceiling') END;
END;
CREATE TRIGGER IF NOT EXISTS global_storage_immutable BEFORE UPDATE OF bytes,tier,account_id,payment_ref,id ON global_storage_reservations
BEGIN
 SELECT RAISE(ABORT,'reservation allocation immutable');
END;
