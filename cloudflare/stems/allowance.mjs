import {activePaidStudioMembershipSQL} from '../paid-subscription-store.mjs';

export const LIMIT = 5;
export const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const currentBusiness = `EXISTS (SELECT 1 FROM (${activePaidStudioMembershipSQL}) WHERE plan = 'PRO_BUSINESS')`;
const countSQL = 'SELECT count(*) AS used FROM stems_use_receipts WHERE account_id=? AND period_start=?';
const reserveSQL=`
INSERT INTO stems_use_receipts (account_id,operation_id,period_start,period_end,created_at)
SELECT ?,?,?,?,? WHERE ${currentBusiness} AND (${countSQL}) < ?
ON CONFLICT(account_id,operation_id) DO NOTHING`;
const stateSQL=`SELECT ${currentBusiness} AS eligible,
 (${countSQL}) AS used,
 (SELECT period_start FROM stems_use_receipts WHERE account_id=? AND operation_id=?) AS receipt`;
const browserCountSQL='SELECT count(*) FROM stems_browser_receipts WHERE account_id=? AND period_start=?';
const browserStateSQL=`SELECT ${currentBusiness} AS eligible,
 (${browserCountSQL}) AS used,
 (SELECT period_start FROM stems_browser_receipts WHERE account_id=? AND operation_id=?) AS receipt`;
const browserReserveSQL=`
INSERT INTO stems_browser_receipts (account_id,operation_id,period_start)
SELECT ?,?,? WHERE ${currentBusiness} AND (${browserCountSQL}) < ?
ON CONFLICT(account_id,operation_id) DO NOTHING`;
// Retain the current/previous UTC month to reject boundary replays. Use a
// bounded lazy sweep, confined to this feature's opaque counter receipts.
const browserSweepSQL=`DELETE FROM stems_browser_receipts WHERE rowid IN
 (SELECT rowid FROM stems_browser_receipts WHERE period_start<? ORDER BY period_start LIMIT 500)`;
export function month(now=Date.now()) {
  const d=new Date(now), y=d.getUTCFullYear(),m=d.getUTCMonth();
  return [Date.UTC(y,m,1),Date.UTC(y,m+1,1)];
}
export const adminAllowance=()=>({ok:true,plan:'ADMIN',remaining:null,limit:null,endsAt:null,unlimited:true});
export const deny=(error,extra={})=>({ok:false,error,...extra});

export async function accountStemsAllowance(db,accountId,{now=Date.now(),operationId=null,mode='status',browserOnly=false}={}) {
  if(mode!=='status'&&!UUID_V4.test(operationId??''))return deny('invalid_operation');
  const [start,end]=month(now);
  if(browserOnly&&mode!=='status'&&mode!=='use'&&mode!=='receipt')return deny('operation_required');
  const state=db.prepare(browserOnly?browserStateSQL:stateSQL).bind(accountId,now,now,accountId,start,accountId,operationId);
  let row;
  if(mode==='use') {
    // D1 runs both statements transactionally. The single INSERT also performs
    // eligibility and cap checks in SQLite rather than reading then incrementing.
    const date=new Date(start),previousMonth=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-1,1);
    const reserve=browserOnly?db.prepare(browserReserveSQL).bind(accountId,operationId,start,accountId,now,now,accountId,start,LIMIT):
      db.prepare(reserveSQL).bind(accountId,operationId,start,end,now,accountId,now,now,accountId,start,LIMIT);
    const results=await db.batch(browserOnly?[reserve,state,db.prepare(browserSweepSQL).bind(previousMonth)]:[reserve,state]);
    const [write,read]=results;
    if(!results.every(result=>result?.success)||!write||!read)return deny('try_later');
    row=read.results?.[0];
  } else row=await state.first();
  if(!row||!Number.isInteger(row.used)||row.used<0||row.used>LIMIT)return deny('try_later');
  if(!row.eligible)return deny('pro_business_required');
  if(row.receipt!=null&&row.receipt!==start)return deny('operation_expired');
  if(row.receipt==null&&(mode==='separate'||mode==='receipt'))return deny('operation_required');
  if(row.receipt==null&&mode==='use')return deny('quota_exhausted',{remaining:0,limit:LIMIT,endsAt:end});
  return {ok:true,plan:'PRO_BUSINESS',remaining:LIMIT-row.used,limit:LIMIT,endsAt:end,unlimited:false};
}

export async function beginSeparation(db,accountId,operationId,now=Date.now()) {
  const lease=crypto.randomUUID();
  const [start]=month(now);
  const statement=db.prepare(`INSERT INTO stems_separation_runs (account_id,operation_id,lease,pending_until)
    SELECT account_id,operation_id,?,? FROM stems_use_receipts WHERE account_id=? AND operation_id=? AND period_start=? AND ${currentBusiness}
    ON CONFLICT(account_id,operation_id) DO UPDATE SET lease=excluded.lease,pending_until=excluded.pending_until
    WHERE stems_separation_runs.completed_at IS NULL AND stems_separation_runs.pending_until <= ?`)
    .bind(lease,now+15*60*1000,accountId,operationId,start,accountId,now,now,now);
  const result=await statement.run();
  return Number(result?.meta?.changes)===1?lease:null;
}

export async function finishSeparation(db,accountId,operationId,lease,ok,now=Date.now()) {
  const statement=ok?db.prepare(`UPDATE stems_separation_runs SET completed_at=?
    WHERE account_id=? AND operation_id=? AND lease=? AND completed_at IS NULL`).bind(now,accountId,operationId,lease):
    db.prepare(`DELETE FROM stems_separation_runs WHERE account_id=? AND operation_id=? AND lease=? AND completed_at IS NULL`).bind(accountId,operationId,lease);
  const result=await statement.run();
  return Number(result?.meta?.changes)===1;
}
