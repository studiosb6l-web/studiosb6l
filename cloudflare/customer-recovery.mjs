import {ACCOUNT_ORIGIN, trustedAuthOrigin} from './auth-origins.mjs';
import {authReadiness,checkAuthRate} from './auth-readiness.mjs';
import {emailBudget,reserveEmail} from './registration-email.mjs';
import {hashPassword} from './password-verifier.mjs';
import {clearSessionCookie,createSessionToken,hashSessionToken} from './session-tokens.mjs';

const eligible="role IN ('artist','producer','promoter','venue','company','student','visitor') AND verified=1 AND disabled=0 AND EXISTS (SELECT 1 FROM account_onboarding WHERE account_id=accounts.id AND email_verified_at IS NOT NULL AND revoked_at IS NULL) AND NOT EXISTS (SELECT 1 FROM owner_mfa WHERE account_id=accounts.id)";
const requestLink='/api/auth/recovery/start', redeemLink='/api/auth/recovery/redeem';
const tokenShape=/^[A-Za-z0-9_-]{43}$/;
const emailShape=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const accepted={success:true,message:'If the account is eligible, you will receive a password reset email.'};
const badLink={success:false,error:'This link is invalid, expired or already used.'};
const unavailable={success:false,error:'Password recovery is temporarily unavailable.'};
const reply=(status,data,extra={})=>new Response(JSON.stringify(data),{status,headers:{
 'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra
}});
export function customerRecoveryConfigured(env){
 return env?.CUSTOMER_RECOVERY_ENABLED==='true'&&env?.PREVIEW_ISOLATED!=='true'&&env?.STOP_SERVICE!=='true'&&!!env?.DB&&!!emailBudget(env)&&
   env?.REGISTRATION_EMAIL_PROVIDER==='brevo'&&env?.BREVO_SENDER_VERIFIED==='true'&&typeof env.BREVO_API_KEY==='string'&&
   env.BREVO_API_KEY.trim().length>10&&emailShape.test(env.REGISTRATION_FROM_EMAIL||'');
}
async function readJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return {status:415};
 const reader=request.body?.getReader();if(!reader)return {status:400};
 const chunks=[];let n=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>2048){await reader.cancel();return {status:413};}chunks.push(value);}
  const bytes=new Uint8Array(n);let i=0;for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.byteLength;}
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return data&&typeof data==='object'&&!Array.isArray(data)?{data}:{status:400};
 }catch{return {status:400};}
}
async function sendRecovery(env,to,token,transport){
 const url=ACCOUNT_ORIGIN+'/conta/recuperar/#reset='+token;
 const r=await transport('https://api.brevo.com/v3/smtp/email',{
  method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'api-key':env.BREVO_API_KEY.trim(),'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({sender:{email:env.REGISTRATION_FROM_EMAIL,name:'STUDIOSB6L'},to:[{email:to}],
   subject:'Recuperar a palavra-passe · STUDIOSB6L',
   textContent:'Recupera a tua palavra-passe STUDIOSB6L:\n'+url+'\n\nA ligação é válida durante 15 minutos. Se não fizeste este pedido, ignora este email.'
  })
 });
 if(r.status!==201)return false;
 const data=await r.json().catch(()=>null);
 return typeof data?.messageId==='string'&&!!data.messageId;
}
async function start(env,email,transport){
 const db=env.DB;
 const account=await db.prepare(`SELECT id,email FROM accounts WHERE email=? AND ${eligible}`).bind(email).first();
 if(!account)return;
 const now=Date.now();
 await db.prepare('DELETE FROM customer_password_resets WHERE expires_at<=?').bind(now).run();
 // Keep a live link valid when the user requests twice, even if delivery is pending.
 const pending=await db.prepare('SELECT account_id FROM customer_password_resets WHERE account_id=? AND expires_at>?').bind(account.id,now).first();
 if(pending||!(await reserveEmail(env,account.id,now)).allowed)return;
 const {token,hash}=await createSessionToken();
 const stored=await db.prepare(`INSERT INTO customer_password_resets(account_id,token_hash,expires_at)
 SELECT id,?,? FROM accounts WHERE id=? AND email=? AND ${eligible}
 ON CONFLICT(account_id) DO NOTHING`).bind(hash,now+900000,account.id,account.email).run();
 if(Number(stored?.meta?.changes)!==1)return;
 let sent=false;
 try{sent=await sendRecovery(env,account.email,token,transport);}finally{
  if(!sent)await db.prepare('DELETE FROM customer_password_resets WHERE account_id=? AND token_hash=?').bind(account.id,hash).run();
 }
}
export async function customerRecovery(request,env={},ctx,{transport=(...args)=>globalThis.fetch(...args)}={}){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(url.origin!==ACCOUNT_ORIGIN||origin!==ACCOUNT_ORIGIN||!trustedAuthOrigin(origin))return reply(403,{success:false,error:'Forbidden'});
 if(request.method!=='POST')return reply(405,{success:false,error:'Method not allowed'},{Allow:'POST'});
 if(url.pathname!==requestLink&&url.pathname!==redeemLink)return reply(404,{success:false,error:'Not found'});
 if(!customerRecoveryConfigured(env))return reply(503,unavailable);
 const limited=await checkAuthRate(request,env,url.pathname===requestLink?'recovery-start':'recovery-redeem');
 if(limited)return reply(limited,unavailable);
 const input=await readJson(request);if(input.status)return reply(input.status,{success:false,error:'Invalid request'});
 const {data}=input;
 try{
  if(!(await authReadiness(env)).enabled)return reply(503,unavailable);
  if(url.pathname===requestLink){
   if(typeof ctx?.waitUntil!=='function')return reply(503,unavailable);
   const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
   if(email.length<=254&&emailShape.test(email))ctx.waitUntil(start(env,email,transport).catch(()=>{}));
   return reply(202,accepted);
  }
  if(typeof data.token!=='string'||!tokenShape.test(data.token))return reply(400,badLink);
  if(typeof data.password!=='string'||data.password.length<12||data.password.length>128||
     new TextEncoder().encode(data.password).length>512||data.password!==data.passwordConfirmation)
   return reply(400,{success:false,error:'Enter matching passwords with 12 to 128 characters.'});
  const db=env.DB,hash=await hashSessionToken(data.token);
  const target=await db.prepare(`SELECT accounts.id FROM customer_password_resets r JOIN accounts ON accounts.id=r.account_id
   WHERE r.token_hash=? AND r.expires_at>? AND r.redeemed_nonce IS NULL AND ${eligible}`).bind(hash,Date.now()).first();
  if(!target)return reply(400,badLink);
  const verifier=await hashPassword(data.password),nonce=crypto.randomUUID();
  const results=await db.batch([
   db.prepare(`UPDATE customer_password_resets SET redeemed_nonce=? WHERE token_hash=? AND account_id=? AND expires_at>? AND redeemed_nonce IS NULL
    AND EXISTS(SELECT 1 FROM accounts WHERE id=customer_password_resets.account_id AND ${eligible})`).bind(nonce,hash,target.id,Date.now()),
   db.prepare(`UPDATE accounts SET password_hash=? WHERE id=? AND ${eligible}
    AND EXISTS(SELECT 1 FROM customer_password_resets WHERE account_id=accounts.id AND redeemed_nonce=?)`).bind(verifier,target.id,nonce),
   db.prepare('DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM customer_password_resets WHERE account_id=? AND redeemed_nonce=?)').bind(target.id,target.id,nonce),
   db.prepare('DELETE FROM customer_password_resets WHERE account_id=? AND redeemed_nonce=?').bind(target.id,nonce)
  ]);
  if(![0,1,3].every(i=>Number(results[i]?.meta?.changes)===1))return reply(400,badLink);
  return reply(200,{success:true},{'Set-Cookie':clearSessionCookie()});
 }catch{return reply(503,unavailable);}
}
