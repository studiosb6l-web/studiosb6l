import {activePaidStudioMembershipSQL} from '../paid-subscription-store.mjs';

export const BUSINESS_LIMIT = 10;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function monthlyWindow(now) {
  const date = new Date(now);
  return [
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1),
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1),
  ];
}

const currentBusiness = `EXISTS (SELECT 1 FROM (${activePaidStudioMembershipSQL}) WHERE plan = 'PRO_BUSINESS')`;

const reserve = `
WITH candidate(account_id,operation_id,period_start,period_end,action) AS (VALUES(?,?,?,?,?))
INSERT INTO media_use_receipts(account_id,operation_id,period_start,period_end,action,format)
SELECT c.account_id,c.operation_id,c.period_start,c.period_end,c.action,'wav'
FROM candidate AS c
LEFT JOIN rx_export_quota AS q ON q.account_id=c.account_id AND q.period_start=c.period_start
WHERE ${currentBusiness} AND (q.account_id IS NULL OR (q.period_end=c.period_end AND q.used<?))
ON CONFLICT(account_id,operation_id) DO NOTHING
`;

const readReceipt = `
SELECT r.action,r.period_start,r.period_end,q.used,${currentBusiness} AS eligible
FROM (SELECT 1)
LEFT JOIN media_use_receipts AS r ON r.account_id=? AND r.operation_id=?
LEFT JOIN rx_export_quota AS q
ON q.account_id=r.account_id AND q.period_start=r.period_start AND q.period_end=r.period_end
`;

export async function businessUses(db, accountId, now) {
  const [start,end] = monthlyWindow(now);
  const row = await db.prepare(`SELECT used FROM rx_export_quota
    WHERE account_id=? AND period_start=? AND period_end=?`).bind(accountId,start,end).first();
  return {ok:true, remaining:BUSINESS_LIMIT-(row?.used??0), endsAt:end};
}

export async function reserveBusinessUse(db, accountId, action, operationId, now) {
  if (!uuidV4.test(operationId ?? '')) return {ok:false, reason:'invalid_operation_id'};
  const [start,end] = monthlyWindow(now);
  // D1 executes the receipt and its counter trigger in one transaction. The
  // same operation can retry at the cap, and a revoked membership cannot retry.
  const [reservation,lookup] = await db.batch([
    db.prepare(reserve).bind(accountId,operationId,start,end,action,accountId,now,now,BUSINESS_LIMIT),
    db.prepare(readReceipt).bind(accountId,now,now,accountId,operationId),
  ]);
  if (!reservation?.success || !lookup?.success || !lookup.results?.[0])
    return {ok:false, reason:'try_later'};
  const row = lookup.results[0];
  if (!row.eligible) return {ok:false, reason:'paid_subscription_required'};
  if (!row.action) return {ok:false, reason:'quota_exhausted'};
  if (row.action!==action || row.period_start!==start || row.period_end!==end)
    return {ok:false, reason:'operation_mismatch'};
  if (!Number.isInteger(row.used) || row.used<1 || row.used>BUSINESS_LIMIT)
    return {ok:false, reason:'try_later'};
  return {ok:true, remaining:BUSINESS_LIMIT-row.used, endsAt:end};
}
