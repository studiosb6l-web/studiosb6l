export const EXPORT_LIMIT = 10;
const formats = new Map([['INTERMEDIATE','mp3'],['PRO_BUSINESS','wav']]);
// Server-side boundary only: resolve the verified paid subscription from the
// server's entitlement store. Never pass a browser body or an ambassador grant.
export function planExport({accountId,subscription,ambassadorActive,now=Date.now(),format}){
 if(ambassadorActive!==false)return {ok:false,reason:ambassadorActive===true?'ambassador_blocked':'ambassador_status_unverified'};
 if(typeof accountId!=='string'||!accountId||!subscription||subscription.accountId!==accountId||subscription.source!=='verified_subscription'||subscription.status!=='active_paid')
  return {ok:false,reason:'paid_subscription_required'};
 const allowed=formats.get(subscription.tier);
 if(!allowed||format!==allowed)return {ok:false,reason:'format_not_allowed'};
 const from=subscription.monthlyQuotaPeriodStart,to=subscription.monthlyQuotaPeriodEnd;
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from>now||to<=now||to-from<27*86400000||to-from>32*86400000)
  return {ok:false,reason:'monthly_quota_period_unverified'};
 return {ok:true,accountId,periodStart:from,periodEnd:to,allowed,limit:EXPORT_LIMIT};
}
// An atomic statement; the bindings must come from planExport and a server
// clock. Defer real wiring to the verified Stripe entitlement launch.
export const consumeSQL=`INSERT INTO rx_export_quota(account_id,period_start,period_end,used)
VALUES(?1,?2,?3,1)
ON CONFLICT(account_id,period_start) DO UPDATE SET used=used+1
WHERE used < 10 AND period_end=excluded.period_end
RETURNING used,period_end`;
export const quotaDDL=`CREATE TABLE IF NOT EXISTS rx_export_quota (
 account_id TEXT NOT NULL, period_start INTEGER NOT NULL, period_end INTEGER NOT NULL,
 used INTEGER NOT NULL CHECK(used BETWEEN 1 AND 10),
 PRIMARY KEY(account_id,period_start), CHECK(period_end>period_start)
) WITHOUT ROWID`;
