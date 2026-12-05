import {planMediaUse} from './studio-allowance.mjs';

// Private draft. Not a migration and not imported by the public Worker.
// Pair this with the existing monthly quota table in a verified environment.
export const allowanceReceiptDDL = `
CREATE TABLE IF NOT EXISTS media_use_receipts (
 account_id TEXT NOT NULL, operation_id TEXT NOT NULL, period_start INTEGER NOT NULL,
 period_end INTEGER NOT NULL, action TEXT NOT NULL, format TEXT NOT NULL,
 PRIMARY KEY (account_id, operation_id),
 CHECK (period_end>period_start),
 CHECK (length(operation_id)=36),
 CHECK ((action='rx' AND format IN ('mp3','wav')) OR (action='studio_finalize' AND format='wav'))
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS media_use_receipts_expiry ON media_use_receipts(period_end);
CREATE TRIGGER IF NOT EXISTS media_use_receipts_count AFTER INSERT ON media_use_receipts
BEGIN
 INSERT INTO rx_export_quota(account_id,period_start,period_end,used)
 VALUES(NEW.account_id,NEW.period_start,NEW.period_end,1)
 ON CONFLICT(account_id,period_start) DO UPDATE SET used=used+1;
END;
`;

const reserve = `
WITH candidate(account_id,operation_id,period_start,period_end,action,format) AS (VALUES(?,?,?,?,?,?))
INSERT INTO media_use_receipts(account_id,operation_id,period_start,period_end,action,format)
SELECT c.account_id,c.operation_id,c.period_start,c.period_end,c.action,c.format
FROM candidate AS c
LEFT JOIN rx_export_quota AS q ON q.account_id=c.account_id AND q.period_start=c.period_start
WHERE q.account_id IS NULL OR (q.period_end=c.period_end AND q.used<10)
ON CONFLICT(account_id,operation_id) DO NOTHING
`;
const read = `
SELECT r.action,r.format,r.period_start,r.period_end,q.used
FROM media_use_receipts AS r
LEFT JOIN rx_export_quota AS q
ON q.account_id=r.account_id AND q.period_start=r.period_start AND q.period_end=r.period_end
WHERE r.account_id=? AND r.operation_id=?
`;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * An opaque UUID from one deliberate local operation, not a media ID, key,
 * hash, filename, or entitlement. Ensure callers resolve fresh authority on
 * EVERY request, generate a new ID for a new job, and keep retries to the same
 * job. This does not claim DRM for locally processed files.
 */
export async function reserveMediaUseOnce(db, verified, operationId) {
 const d=planMediaUse(verified);
 if(!d.ok)return d;
 if(typeof operationId!=='string'||!uuidV4.test(operationId))return {ok:false,reason:'invalid_operation_id'};
 try {
  // D1 batch is transactional. The trigger runs once for a newly inserted
  // receipt. Duplicate receipts and blocked reservations never invoke it.
  const [reservation,lookup]=await db.batch([
   db.prepare(reserve).bind(d.accountId,operationId,d.periodStart,d.periodEnd,verified.action,d.allowed),
   db.prepare(read).bind(d.accountId,operationId)
  ]);
  if(!reservation?.success||!lookup?.success||!Array.isArray(lookup.results))return {ok:false,reason:'try_later'};
  const row=lookup.results[0];
  if(!row)return {ok:false,reason:'quota_exhausted'};
  if(row.action!==verified.action||row.format!==d.allowed||row.period_start!==d.periodStart||row.period_end!==d.periodEnd)
   return {ok:false,reason:'operation_mismatch'};
  if(!Number.isInteger(row.used)||row.used<1||row.used>d.limit)return {ok:false,reason:'try_later'};
  return {ok:true,remaining:d.limit-row.used,endsAt:d.periodEnd};
 } catch {return {ok:false,reason:'try_later'};}
}
