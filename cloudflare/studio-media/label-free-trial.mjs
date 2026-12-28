import {professionalAdmissionEvidenceSQL} from '../professional-admission-policy.mjs';
import {ROLES} from '../authorization-policy.mjs';

// Free Label uses a separate credit from the paid shared monthly allowance.
export const LABEL_TRIAL_SECONDS=30;
const LEASE_MS=120_000;
const officialAccountId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const off=value=>value===undefined||value==='false';

// The canary is distinct from public rollout. Conflicting or malformed settings
// never grant access. Do not retain an allowlist ID when enabling public mode.
export function labelTrialMode(env,session){
 const publicFlag=env.LABEL_FREE_TRIAL_ENABLED,qaFlag=env.LABEL_FREE_TRIAL_QA_ENABLED;
 const qaId=env.LABEL_FREE_TRIAL_QA_ACCOUNT_ID;
 if(publicFlag==='true'&&off(qaFlag)&&qaId===undefined)return 'public';
 if(qaFlag==='true'&&off(publicFlag)&&typeof qaId==='string'&&officialAccountId.test(qaId)&&session?.verified===true&&!session.disabled&&session.userId===qaId)return 'qa';
 return null;
}
const operationPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const professionalRoles=ROLES.filter(role=>!['owner','visitor'].includes(role));
const allowedRoles=new Set(['visitor',...professionalRoles]);
const accounts="accounts a LEFT JOIN account_onboarding o ON o.account_id=a.id";
// Use the canonical admission evidence bound to the current account and confirmed
// free branch only. As for subscription initiation, any paid history excludes
// another acquisition offer, including an expired or revoked entitlement.
const eligible=`a.id=? AND a.role=? AND a.verified=1 AND a.disabled=0
 AND NOT EXISTS (SELECT 1 FROM paid_subscription_entitlements s WHERE s.account_id=a.id)
 AND (a.role='visitor' OR (
   a.role IN (${professionalRoles.map(role=>"'"+role+"'").join(',')})
   AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL
   AND o.paid_at IS NULL AND ${professionalAdmissionEvidenceSQL}
 ))`;
const accountSql="SELECT 1 AS eligible FROM "+accounts+" WHERE "+eligible;
const accountExists="EXISTS ("+accountSql+")";
export async function labelTrialEligible(db,session){
 if(session?.verified!==true||session.disabled||!allowedRoles.has(session.role)||!session.userId)return false;
 return !!await db.prepare(accountSql).bind(session.userId,session.role).first();
}
export async function labelTrial(db,accountId,now,{role='visitor',action,operation}={}){
 const trialAccount=role==='visitor'?'visitor':'professional';
 async function read(){
  return db.prepare("SELECT operation_id,expires_at,consumed_at FROM label_free_trials WHERE account_id=?").bind(accountId).first();
 }
 function status(row,ok=true,reason){
  const state=row?.consumed_at!=null?'used':row?.expires_at>now?'in_progress':'available';
  return {ok,trial:true,trialAccount,remaining:state==='available'?1:0,trialState:state,maxSeconds:LABEL_TRIAL_SECONDS,...(reason?{reason}:{})};
 }
 if(!action)return status(await read());
 if(!['reserve','complete','cancel','download'].includes(action)||!operationPattern.test(operation??''))return status(await read(),false,'invalid_trial_operation');
 if(!allowedRoles.has(role)||!await db.prepare(accountSql).bind(accountId,role).first())
  return {ok:false,trial:true,trialAccount,remaining:0,trialState:'unavailable',reason:'sign_in_required'};
 if(action==='reserve'){
  await db.prepare(`INSERT INTO label_free_trials(account_id,operation_id,reserved_at,expires_at,consumed_at)
    SELECT a.id,?,?,?,NULL FROM ${accounts} WHERE ${eligible}
    ON CONFLICT(account_id) DO UPDATE SET operation_id=excluded.operation_id,
      reserved_at=excluded.reserved_at,expires_at=excluded.expires_at
    WHERE label_free_trials.consumed_at IS NULL AND label_free_trials.expires_at<=excluded.reserved_at`)
    .bind(operation,now,now+LEASE_MS,accountId,role).run();
 }else if(action==='complete'){
  await db.prepare("UPDATE label_free_trials SET consumed_at=? WHERE account_id=? AND operation_id=? AND consumed_at IS NULL AND expires_at>? AND "+accountExists)
    .bind(now,accountId,operation,now,accountId,role).run();
 }else if(action==='cancel'){
  await db.prepare("DELETE FROM label_free_trials WHERE account_id=? AND operation_id=? AND consumed_at IS NULL AND "+accountExists)
    .bind(accountId,operation,accountId,role).run();
 }
 const row=await read();
 const owned=row?.operation_id===operation;
 if(action==='cancel')return status(row);
 if(owned&&((action!=='reserve'&&row.consumed_at!=null)||(action==='reserve'&&row.consumed_at==null&&row.expires_at>now)))return status(row);
 if(row?.consumed_at!=null)return status(row,false,'trial_used');
 if(row?.expires_at>now)return status(row,false,'trial_in_progress');
 return status(row,false,'trial_lease_expired');
}
