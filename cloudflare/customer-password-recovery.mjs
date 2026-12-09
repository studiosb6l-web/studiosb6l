import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {authReadiness,checkAuthRate} from './auth-readiness.mjs';
import {emailBudget,reserveEmail} from './registration-email.mjs';
import {hashPassword} from './password-verifier.mjs';
import {createSessionToken,hashSessionToken} from './session-tokens.mjs';

export const RECOVERY_PAGE='/conta/recuperar/';
export const RECOVERY_REQUEST='/api/auth/password-recovery/request';
export const RECOVERY_COMPLETE='/api/auth/password-recovery/complete';
const TOK=/^[A-Za-z0-9_-]{43}$/;
const EMAIL=/^[^\s@]{1,100}@[^\s@]{1,100}\.[^\s@]{2,50}$/;
const ELIGIBLE="a.role IN ('artist','producer','promoter','venue','company','student','visitor') AND a.disabled=0 AND (a.verified=1 OR o.email_verified_at IS NOT NULL)";
const VALID_TOKEN="SELECT a.id FROM customer_password_resets r JOIN accounts a ON a.id=r.account_id LEFT JOIN account_onboarding o ON o.account_id=a.id WHERE r.token_hash=? AND r.expires_at>? AND "+ELIGIBLE;
const HEADERS={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...HEADERS,'Content-Type':'application/json; charset=utf-8'}});
const refused=()=>reply(400,{success:false,error:'invalid_request'});
const invalidToken=()=>reply(400,{success:false,error:'invalid_or_expired_link'});
const reserveUnavailable=()=>reply(503,{success:false,error:'temporarily_unavailable'});

export function recoveryConfigured(env){
 return env?.PASSWORD_RECOVERY_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'&&!!emailBudget(env)&&(
  env.PASSWORD_RECOVERY_EMAIL_SERVICE_READY==='true'&&typeof env.EMAIL_SERVICE?.fetch==='function'||
  env.REGISTRATION_EMAIL_PROVIDER==='brevo'&&typeof env.BREVO_API_KEY==='string'&&env.BREVO_API_KEY.trim().length>10&&env.BREVO_SENDER_VERIFIED==='true'&&EMAIL.test(env.REGISTRATION_FROM_EMAIL||''));
}

async function body(request){
 const reader=request.body?.getReader();
 if(!reader)return null;
 try{
  const parts=[];let size=0;
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>2048){void reader.cancel().catch(()=>{});return null}parts.push(value);
  }
  const bytes=new Uint8Array(size);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;
 }catch{return null}
 finally{reader.releaseLock()}
}

async function sendResetEmail(env,to,token){
 const resetUrl=ACCOUNT_ORIGIN+RECOVERY_PAGE+'#reset='+token;
 if(env.PASSWORD_RECOVERY_EMAIL_SERVICE_READY==='true'&&typeof env.EMAIL_SERVICE?.fetch==='function'){
  const result=await env.EMAIL_SERVICE.fetch(new Request('https://email.internal/password-recovery',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,resetUrl,expiresInMinutes:30})}));
  return result.ok;
 }
 const result=await fetch('https://api.brevo.com/v3/smtp/email',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'api-key':env.BREVO_API_KEY.trim(),'Content-Type':'application/json'},
  body:JSON.stringify({sender:{email:env.REGISTRATION_FROM_EMAIL,name:'STUDIOSB6L'},to:[{email:to}],subject:'Reset your password / Recuperar palavra-passe · STUDIOSB6L',textContent:'Use this link within 30 minutes to reset your STUDIOSB6L password. If you did not ask for it, ignore this email.\n\nUsa esta ligação em 30 minutos para redefinir a tua palavra-passe. Se não a pediste, ignora este email.\n\n'+resetUrl})
 });
 return result.status===201;
}

async function issue(env,email){
 const now=Date.now();
 // Skip hot accounts before reserving from the shared free email budget.
 const account=await env.DB.prepare('SELECT a.id FROM accounts a LEFT JOIN account_onboarding o ON o.account_id=a.id LEFT JOIN account_email_send_locks l ON l.account_id=a.id WHERE a.email=? AND '+ELIGIBLE+' AND (l.available_after IS NULL OR l.available_after<=?)').bind(email,now).first();
 if(!account||!(await reserveEmail(env,account.id,now)).allowed)return;
 const {token,hash}=await createSessionToken();
 const stored=await env.DB.prepare('INSERT INTO customer_password_resets(account_id,token_hash,expires_at) SELECT a.id,?,? FROM accounts a LEFT JOIN account_onboarding o ON o.account_id=a.id WHERE a.id=? AND a.email=? AND '+ELIGIBLE+' ON CONFLICT(account_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at').bind(hash,now+30*60*1000,account.id,email).run();
 if(stored?.meta?.changes!==1)return;
 // If delivery fails, remove this token only, never a later reset request.
 let sent=false;try{sent=await sendResetEmail(env,email,token)}catch{}
 if(!sent)await env.DB.prepare('DELETE FROM customer_password_resets WHERE account_id=? AND token_hash=?').bind(account.id,hash).run();
}

export async function customerPasswordRecovery(request,env,ctx){
 const url=new URL(request.url);
 if(url.origin!==ACCOUNT_ORIGIN||url.search||!recoveryConfigured(env))return reply(404,{success:false});
 if(url.pathname===RECOVERY_PAGE){
  if(request.method!=='GET')return reply(405,{success:false});
  return (await authReadiness(env)).enabled?recoveryPage():reserveUnavailable();
 }
 if(request.method!=='POST')return reply(405,{success:false});
 if(request.headers.get('Origin')!==ACCOUNT_ORIGIN||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return refused();
 const limited=await checkAuthRate(request,env,'password-recovery');
 if(limited)return reply(limited,{success:false,error:'temporarily_unavailable'});
 if(!(await authReadiness(env)).enabled)return reserveUnavailable();
 const data=await body(request);
 if(!data)return refused();
 if(url.pathname===RECOVERY_REQUEST){
  const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
  // Defer all work that depends on account existence. Respond identically even
  // if the address is unknown, ineligible or the budget has been exhausted.
  if(EMAIL.test(email)){
   const pending=issue(env,email).catch(()=>{});
   if(ctx?.waitUntil)ctx.waitUntil(pending);else await pending;
  }
  return reply(202,{success:true});
 }
 if(url.pathname!==RECOVERY_COMPLETE)return reply(404,{success:false});
 if(typeof data.token!=='string'||!TOK.test(data.token))return invalidToken();
 if(typeof data.password!=='string'||data.password.length<12||data.password.length>128||new TextEncoder().encode(data.password).length>512)return refused();
 try{
  const tokenHash=await hashSessionToken(data.token);
  if(!await env.DB.prepare(VALID_TOKEN).bind(tokenHash,Date.now()).first())return invalidToken();
  const next=await hashPassword(data.password);
  // Recheck expiry and eligibility in the same statement as the change.
  // The SQL trigger consumes all links and invalidates customer sessions.
  const changed=await env.DB.prepare("UPDATE accounts SET password_hash=? WHERE id=("+VALID_TOKEN+") AND 2=(SELECT COUNT(*) FROM sqlite_schema WHERE type='trigger' AND name IN ('customer_password_changed','customer_email_changed') AND tbl_name='accounts')").bind(next,tokenHash,Date.now()).run();
  return changed?.meta?.changes===1?reply(200,{success:true}):invalidToken();
 }catch{return reserveUnavailable()}
}

function recoveryPage(){
 const nonce=crypto.randomUUID().replace(/-/g,'');
 const code=`(()=>{'use strict';const token=new URLSearchParams(location.hash.slice(1)).get('reset')||'';if(location.hash)history.replaceState(null,'',location.pathname);const reset=/^[A-Za-z0-9_-]{43}$/.test(token);const form=document.getElementById(reset?'reset':'request');const status=document.getElementById('status');form.hidden=false;form.addEventListener('submit',async e=>{e.preventDefault();const fields=form.elements;if(reset&&fields.password.value!==fields.confirmation.value){status.textContent='Passwords do not match. / As palavras-passe não coincidem.';fields.confirmation.focus();return}const button=form.querySelector('button');button.disabled=true;status.textContent='Please wait… / Aguarda…';try{const r=await fetch('${RECOVERY_REQUEST}'.replace('/request',reset?'/complete':'/request'),{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(reset?{token,password:fields.password.value}:{email:fields.email.value})});if(!r.ok){status.textContent=r.status===400&&reset?'This link is invalid or expired, or the password is not valid. / Ligação inválida ou expirada, ou palavra-passe inválida.':'Try again later. / Tenta novamente mais tarde.';return}form.reset();form.hidden=true;status.textContent=reset?'Password changed. You can sign in now. / Palavra-passe alterada. Já podes entrar.':'If there is an eligible account, check your email for a link. / Se existir uma conta elegível, consulta o teu email.';}catch{status.textContent='Try again later. / Tenta novamente mais tarde.'}finally{button.disabled=false}})})();`;
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Password recovery · STUDIOSB6L</title><style nonce="${nonce}">*{box-sizing:border-box}body{background:#0a1019;color:#f4f0e8;font:17px/1.5 system-ui,sans-serif;margin:0}main{max-width:38rem;margin:auto;padding:2rem}input,button{display:block;width:100%;margin:.3rem 0 1rem;padding:.7rem;font:inherit;border:1px solid #deb96a;border-radius:.4rem}button{background:#deb96a;color:#101721}a{color:#deb96a}</style><main><h1>Password recovery <span lang="pt">/ Recuperar palavra-passe</span></h1><form id="request" hidden><label>Email<input type="email" name="email" required autocomplete="email" maxlength="252"></label><button>Send link / Enviar ligação</button></form><form id="reset" hidden><label>New password / Nova palavra-passe<input type="password" name="password" required autocomplete="new-password" minlength="12" maxlength="128"></label><label>Confirm password / Repetir palavra-passe<input type="password" name="confirmation" required autocomplete="new-password" minlength="12" maxlength="128"></label><button>Change password / Alterar palavra-passe</button></form><p id="status" role="status" aria-live="polite"></p><p><a href="${RECOVERY_PAGE}">Request a new link / Pedir nova ligação</a></p><p><a href="/conta/">Back to sign-in / Voltar a entrar</a></p><noscript>JavaScript required. / É necessário JavaScript.</noscript></main><script nonce="${nonce}">${code}</script></html>`,{headers:{...HEADERS,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
