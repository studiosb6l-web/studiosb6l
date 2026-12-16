import {professionalAdmissionEvidenceSQL} from './professional-admission-policy.mjs';
// Only trusted, verified provider reconciliation may populate this ledger.
export const activePaidMembershipSQL = `SELECT s.plan,s.paid_until FROM paid_subscription_entitlements s JOIN accounts a ON a.id=s.account_id JOIN account_onboarding o ON o.account_id=a.id WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL AND ${professionalAdmissionEvidenceSQL} AND s.revoked_at IS NULL AND s.verified_at<=? AND s.paid_until>? LIMIT 1`;
// Studio tools require a paid subscription and an account without an active ambassador grant.
const noAmbassador=`AND NOT EXISTS (
 SELECT 1 FROM ambassador_grants g JOIN ambassador_invites i ON i.id=g.invite_id
 WHERE g.account_id=a.id AND g.revoked_at IS NULL AND i.revoked_at IS NULL
 AND i.redeemed_by=a.id AND i.redeemed_at IS NOT NULL
)`;
const paidStudio = activePaidMembershipSQL
 .replace('a.id=?', 'a.id=(SELECT account_id FROM studio_request)')
 .replace('s.verified_at<=?', 's.verified_at<=(SELECT checked_at FROM studio_request)')
 .replace('s.paid_until>?', 's.paid_until>(SELECT expires_after FROM studio_request)')
 .replace(/ LIMIT 1$/, ' '+noAmbassador);
export const activePaidStudioMembershipSQL=`
WITH studio_request(account_id,checked_at,expires_after) AS (VALUES(?,?,?))
SELECT plan,paid_until,0 AS studio_exception FROM (${paidStudio})
UNION ALL
SELECT 'PRO_BUSINESS' AS plan, NULL AS paid_until, 1 AS studio_exception
FROM studio_request r
JOIN accounts a ON a.id=r.account_id
JOIN account_onboarding o ON o.account_id=a.id
JOIN ambassador_grants g ON g.account_id=a.id
JOIN ambassador_invites i ON i.id=g.invite_id
JOIN ambassador_studio_exceptions e ON e.invite_id=i.id
WHERE a.verified=1 AND a.disabled=0
 AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL
 AND g.revoked_at IS NULL AND i.revoked_at IS NULL
 AND i.redeemed_by=a.id AND i.redeemed_at IS NOT NULL
 AND e.revoked_at IS NULL AND e.granted_at<=r.checked_at
LIMIT 1`;
export async function loadPaidMembership(accountId,env,now=Date.now(),{studio=false}={}){
 if(env?.PAID_SUBSCRIPTIONS_VERIFIED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!env.DB||typeof accountId!=='string'||!accountId)return null;
 const row=await env.DB.prepare(studio?activePaidStudioMembershipSQL:activePaidMembershipSQL).bind(accountId,now,now).first();
 if(studio&&row?.studio_exception===1)return {disabled:false,paymentVerified:false,plan:'PRO_BUSINESS',studioException:true};
 if(!row||!['PRO','MASTER_PRO','PRO_BUSINESS'].includes(row.plan)||!Number.isFinite(row.paid_until)||row.paid_until<=now)return null;
 return {disabled:false,paymentVerified:true,plan:row.plan,paidUntil:row.paid_until};
}
