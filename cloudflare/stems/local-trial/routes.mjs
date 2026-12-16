import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../../auth-origins.mjs';
import {resolveSession} from '../../session-guard.mjs';
import {authReadiness,checkAuthRate} from '../../auth-readiness.mjs';
import {visitorRegistrationConfigured} from '../../account-registration.mjs';
import {localTrialCredit} from './credit.mjs';

export const LOCAL_ASSETS='/__mesa_local_trial/';
const ENTRY='/estudio/stems/teste/';
const API='/api/stems/local-trial/';
const SESSION_RESUME='?retomar=1';
// The cross-site click from www may omit the Strict session cookie. Once on this
// origin, check the existing session without changing it or consuming credit.
const sessionProbe=`fetch('/api/auth/session',{credentials:'same-origin',cache:'no-store',redirect:'error'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.success===true&&d.user?.role==='visitor')location.replace('/estudio/stems/teste/?retomar=1');}).catch(()=>{});`;
const sessionProbeHash="'sha256-M+ov1mQch54jiScW0HPz4lJo9LPtnnbT+Y3b12ZAPv8='";

const assets=new Map([
 ['trial-page.html','text/html; charset=utf-8'],
 ['trial-ui.mjs','text/javascript; charset=utf-8'],
 ['trial-controller.mjs','text/javascript; charset=utf-8'],
 ['local-audio.mjs','text/javascript; charset=utf-8']
]);
const headers={
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
 'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; media-src blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
};
const json=(status,info)=>Response.json(info,{status,headers});
const active=env=>env.STEMS_LOCAL_TRIAL_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&
 env.PREVIEW_ISOLATED!=='true'&&env.LOGIN_ENABLED==='true'&&env.VISITOR_ENABLED==='true'&&
 !!env.DB&&typeof env.STUDIO_MEDIA_ASSETS?.fetch==='function'&&typeof env.AUTH_RATE_LIMIT?.limit==='function';
export const isLocalTrialPath=p=>p.startsWith(ENTRY)||p.startsWith(API);

export async function mesaLocalTrial(request,env){
 const url=new URL(request.url),path=url.pathname,origin=request.headers.get('Origin');
 const resuming=request.method==='GET'&&path===ENTRY&&url.search===SESSION_RESUME;
 if(url.origin!==ACCOUNT_ORIGIN||(url.search&&!resuming)||request.headers.has('Authorization'))return json(404,{available:false});
 if(path===API+'availability'){
  if(request.method!=='GET'||(origin&&origin!==ACCOUNT_ORIGIN&&origin!==WEBSITE_ORIGIN))return json(404,{available:false});
  const responseHeaders={...headers,Vary:'Origin'};
  if(origin===WEBSITE_ORIGIN)responseHeaders['Access-Control-Allow-Origin']=WEBSITE_ORIGIN;
  const available=active(env)&&env.STEMS_LOCAL_TRIAL_PUBLIC_ENABLED==='true'&&visitorRegistrationConfigured(env)&&
   (await authReadiness(env)).enabled;
  return Response.json({available},{headers:responseHeaders});
 }
 if(origin&&origin!==ACCOUNT_ORIGIN)return json(403,{available:false});
 if(!active(env))return json(404,{available:false});
 if(path.startsWith(API))return localTrialCredit(request,env,{
  accountOrigin:ACCOUNT_ORIGIN,resolveSession,
  checkLimit:async(r,e)=>(await checkAuthRate(r,e,'mesa-local-trial'))===null
 });
 if(request.method!=='GET')return json(405,{available:false});
 const name=path.slice(ENTRY.length)||'trial-page.html';
 if(!assets.has(name))return json(404,{available:false});
 const session=await resolveSession(request,env);
 if(session?.role!=='visitor'){
  if(path!==ENTRY)return json(401,{available:false});
  const message=session
   ?'A sessão aberta não é VISITOR. Termina-a no portal e entra com uma conta VISITOR para experimentar.'
   :'Entra com a tua conta VISITOR gratuita. Depois de entrares, voltas automaticamente a esta página.';
  const probe=!session&&!resuming;
  const csp=headers['Content-Security-Policy'].replace("script-src 'self'",probe?'script-src '+sessionProbeHash:"script-src 'none'");
  return new Response(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Experimentar a Mesa grátis | STUDIOSB6L</title><style>:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:clamp(16px,5vw,36px);background:#0b111c;color:#f5efe5;font:1rem/1.55 system-ui,sans-serif}main{width:min(100%,36rem);padding:clamp(20px,5vw,40px);border:1px solid #aa8948;border-radius:20px;background:#141e2e}h1{margin:.25rem 0;font:700 clamp(1.7rem,6vw,2.4rem)/1.15 Georgia,serif}.brand{margin:0;color:#e9cc8a;font-size:.85rem;font-weight:800;letter-spacing:.14em}.actions{display:grid;gap:12px;margin:1.5rem 0}.actions a{display:block;text-align:center;padding:12px 16px;border:1px solid #e9cc8a;border-radius:9px;color:#0b111c;background:#e9cc8a;font-weight:750}.actions a+a{color:#f5efe5;background:transparent}a:focus-visible{outline:3px solid #fff;outline-offset:3px}small{color:#e0d7c8}</style></head><body><main><p class="brand">STUDIOSB6L</p><h1>Experimentar a Mesa grátis</h1><p>Experimenta a Mesa com uma faixa de até 5 minutos e 50 MB. Ouve a pré-escuta no teu aparelho, sem enviar o áudio.</p><p>${message}</p><nav class="actions" aria-label="Conta VISITOR"><a href="/conta/?flow=mesa-trial">Entrar na conta</a><a href="${WEBSITE_ORIGIN}/conta/?tipo=visitor&amp;flow=mesa-trial#registration-panel">Criar conta VISITOR grátis</a></nav><small>Um teste por conta com e-mail confirmado. Sem cartão e sem download no teste grátis.</small></main>${probe?'<script>'+sessionProbe+'</script>':''}</body></html>`,{status:401,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp+"; style-src 'sha256-ok8gFqe6+tpuRLqNjMqI1brZMWWmSwvRRUdniw6BAxo='"}});
 }
 const response=await env.STUDIO_MEDIA_ASSETS.fetch(new Request(ACCOUNT_ORIGIN+LOCAL_ASSETS+name,{redirect:'manual'}));
 if(response.status!==200)return json(503,{available:false});
 return new Response(response.body,{headers:{...headers,'Content-Type':assets.get(name)}});
}
