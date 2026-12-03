import {resolveSession} from './session-guard.mjs';
import {createSessionToken,hashSessionToken} from './session-tokens.mjs';
import {checkAuthRate} from './auth-readiness.mjs';

const ORIGIN='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const HOUR=3600000, DAY=24*HOUR, TOKEN=/^[A-Za-z0-9_-]{43}$/;
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
export const visitorReferralsEnabled=env=>env?.VISITOR_REFERRALS_ENABLED==='true'&&env?.VISITOR_ENABLED==='true'&&env?.STOP_SERVICE!=='true'&&!!env?.DB;

export async function visitorReferralApi(request,env){
 if(!visitorReferralsEnabled(env))return reply(503,{success:false});
 if(!['GET','POST','DELETE'].includes(request.method))return reply(405,{success:false});
 const origin=request.headers.get('Origin');
 if((request.method!=='GET'||origin!==null)&&origin!==ORIGIN)return reply(403,{success:false});
 const limited=await checkAuthRate(request,env);
 if(limited)return reply(limited,{success:false});
 const session=await resolveSession(request,env);
 if(!session||session.role==='owner')return reply(401,{success:false});
 const id=session.userId,now=Date.now();
 try{
  // Resolve current account state rather than trusting a formerly valid session alone.
  const owner=await env.DB.prepare('SELECT id FROM accounts WHERE id=? AND verified=1 AND disabled=0').bind(id).first();
  if(!owner)return reply(401,{success:false});
  if(request.method==='GET'){
   const row=await env.DB.prepare('SELECT COUNT(*) AS n FROM visitor_referrals WHERE inviter_id=? AND confirmed_at>=?').bind(id,now-90*DAY).first();
   if(!Number.isSafeInteger(row?.n)||row.n<0)return reply(503,{success:false});
   return reply(200,{success:true,confirmed:row.n});
  }
  if(request.method==='DELETE'){
   await env.DB.prepare('UPDATE visitor_invites SET revoked_at=? WHERE inviter_id=? AND revoked_at IS NULL').bind(now,id).run();
   return reply(200,{success:true});
  }
  // Bounded per-inviter retention. This optional cleanup cannot create records.
  await env.DB.prepare('DELETE FROM visitor_referrals WHERE inviter_id=? AND ((confirmed_at IS NULL AND expires_at<=?) OR confirmed_at<?)').bind(id,now,now-90*DAY).run();
  const {token,hash}=await createSessionToken();
  const expiresAt=now+30*DAY;
  const result=await env.DB.prepare(`INSERT INTO visitor_invites(inviter_id,token_hash,issued_at,expires_at) VALUES(?,?,?,?)
   ON CONFLICT(inviter_id) DO UPDATE SET token_hash=excluded.token_hash,issued_at=excluded.issued_at,expires_at=excluded.expires_at,revoked_at=NULL
   WHERE visitor_invites.issued_at<=?`).bind(id,hash,now,expiresAt,now-HOUR).run();
  if(result?.meta?.changes!==1)return reply(429,{success:false});
  return reply(200,{success:true,url:'https://www.studiosb6l.com/conta/?tipo=visitor#referral='+token,expiresAt});
 }catch{return reply(503,{success:false});}
}

export async function attachVisitorReferral(env,invitee,token,now=Date.now()){
 if(!visitorReferralsEnabled(env)||typeof token!=='string'||!TOKEN.test(token))return;
 try{
  const hash=await hashSessionToken(token);
  // One attribution for a newly-created recipient; no pre-verification counts.
  await env.DB.prepare(`INSERT OR IGNORE INTO visitor_referrals(invitee_id,inviter_id,token_hash,entered_at,expires_at)
    SELECT b.id,a.id,i.token_hash,?,MIN(i.expires_at,?) FROM visitor_invites i
    JOIN accounts a ON a.id=i.inviter_id JOIN accounts b ON b.id=?
    WHERE i.token_hash=? AND i.revoked_at IS NULL AND i.expires_at>? AND i.inviter_id<>b.id
      AND a.verified=1 AND a.disabled=0 AND b.role='visitor' AND b.verified=0 AND b.disabled=0
      AND NOT EXISTS(SELECT 1 FROM visitor_referrals r WHERE r.inviter_id=i.inviter_id LIMIT 1 OFFSET 99)`)
   .bind(now,now+7*DAY,invitee,hash,now).run();
 }catch{/* An unavailable optional referral must not interrupt free registration. */}
}

export async function confirmVisitorReferral(env,invitee,now=Date.now()){
 if(!visitorReferralsEnabled(env))return;
 try{
  await env.DB.prepare(`UPDATE visitor_referrals SET confirmed_at=?
    WHERE invitee_id=? AND confirmed_at IS NULL AND expires_at>?
    AND EXISTS(SELECT 1 FROM accounts b JOIN account_onboarding o ON o.account_id=b.id
     WHERE b.id=visitor_referrals.invitee_id AND b.role='visitor' AND b.verified=1 AND b.disabled=0
       AND o.email_verified_at IS NOT NULL AND o.activated_at IS NOT NULL)
    AND EXISTS(SELECT 1 FROM visitor_invites i JOIN accounts a ON a.id=i.inviter_id
     WHERE i.inviter_id=visitor_referrals.inviter_id AND i.token_hash=visitor_referrals.token_hash
       AND i.revoked_at IS NULL AND i.expires_at>? AND a.verified=1 AND a.disabled=0)`).bind(now,invitee,now,now).run();
 }catch{/* Do not fail an already-completed user verification. */}
}
