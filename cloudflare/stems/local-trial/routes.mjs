import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../../auth-origins.mjs';
import {resolveSession} from '../../session-guard.mjs';
import {authReadiness,checkAuthRate} from '../../auth-readiness.mjs';
import {visitorRegistrationConfigured} from '../../account-registration.mjs';
import {localTrialCredit} from './credit.mjs';

export const LOCAL_ASSETS='/__mesa_local_trial/';
const ENTRY='/estudio/stems/teste/';
const API='/api/stems/local-trial/';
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
 if(url.origin!==ACCOUNT_ORIGIN||url.search||request.headers.has('Authorization'))return json(404,{available:false});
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
  return new Response(`<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Experimentar Mesa</title><h1>Experimentar Mesa</h1><p>Entra com uma conta VISITOR gratuita e confirmada. Depois volta a esta página.</p><p><a href="/conta/">Entrar na conta</a></p><p><a href="${WEBSITE_ORIGIN}/conta/?tipo=visitor#registration-panel">Criar conta VISITOR</a></p></html>`,{status:401,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
 }
 const response=await env.STUDIO_MEDIA_ASSETS.fetch(new Request(ACCOUNT_ORIGIN+LOCAL_ASSETS+name,{redirect:'manual'}));
 if(response.status!==200)return json(503,{available:false});
 return new Response(response.body,{headers:{...headers,'Content-Type':assets.get(name)}});
}
