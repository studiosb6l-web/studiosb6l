import {vocalistOpportunities,VOCALIST_OPPORTUNITIES,VOCALIST_APPLICATIONS,LEGACY_APPLICATION} from './vocalist-opportunities.mjs';
import {privateInboxApi} from './private-inbox-api.mjs';
import {musicStoreQuoteApi} from './music-store-quote.mjs';
import {stripeMusicApi} from './stripe-music-api.mjs';
import {stemsRoutes,STUDIO_ASSET_PREFIX} from './stems/routes.mjs';
import {issueStudioSeal,sealInputValid,sealKeyReady,sealPublicKey} from './studio-seal.mjs';
import {mesaLocalTrial,isLocalTrialPath,LOCAL_ASSETS} from './stems/local-trial/routes.mjs';
import {studioMedia,studioAccountAvailability} from './studio-media/routes.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {loadActiveAmbassadorGrant} from './ambassador-entitlement-store.mjs';
import {verifiedStudioOwner} from './stems/admin.mjs';
import {subscriptionAccountApi,SUBSCRIPTION_ACCOUNT_PATH} from './subscription-account-api.mjs';
import {managedSubscriptionApi,MANAGED_SUBSCRIPTION_CHECKOUT,MANAGED_SUBSCRIPTION_WEBHOOK} from './managed-subscription-api.mjs';
import {privateInboxPortal} from './private-inbox-portal.mjs';
import {readRecordedSettlements} from './finance-reconciliation.mjs';
import {interestsApi} from './interests-api.mjs';
import {buildMarketingDashboard} from '../config/marketing-dashboard.mjs';
import marketingMarkets from '../config/marketing-markets.json' with { type: 'json' };
import marketingCampaigns from '../config/marketing-campaigns.json' with { type: 'json' };
import marketingCopy from '../config/marketing-launch-copy.json' with { type: 'json' };
import {readVerifiedFinanceLedger,readFinanceHistory} from './finance-ledger-read.mjs';
import {financeOwnerPanel} from './finance-owner-panel.mjs';
import {ownerTrafficPanel} from './owner-traffic.mjs';
import {privateFinanceSnapshot} from './hive-finance-dashboard.mjs';
import {privateOpportunityApi} from './hive-private-opportunities.mjs';
import {professionalProfilesApi} from './professional-profiles-api.mjs';
import {transmissionStatusApi} from './transmission-status-api.mjs';
import {ambassadorApi} from './ambassador-api.mjs';
import {ambassadorPortal} from './ambassador-portal.mjs';
import {professionalProfilePortal} from './professional-profile-portal.mjs';
import {SECTORS} from './professional-profile-schema.mjs';
import {authorize} from './authorization-policy.mjs';
import {ownerAuth} from './owner-auth.mjs';
import {ownerPortal} from './owner-portal.mjs';
import {supportApi} from './support-api.mjs';
import {supportPortal} from './support-portal.mjs';
import {queueIncident} from './incident-alerts.mjs';
import {professionalAdmissionWaiverOpen} from './professional-admission-policy.mjs';
import {accountRegistration,registrationConfigured,visitorRegistrationConfigured} from './account-registration.mjs';
import {payhipWebhook} from './payhip-admission.mjs';
import {authReadiness,checkAuthRate} from './auth-readiness.mjs';
// Unified entry point for studiosb6l-artists-api. Deployment configuration and
// the existing D1 binding must be verified before enabling repository builds.
import {trustedAuthOrigin,authResponseOrigin,ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {accountPortal} from './account-portal.mjs';
import {resolveSession} from './session-guard.mjs';
import {login} from './login-worker.mjs';
import logout from './logout-worker.mjs';
import applications from './artists-registration-worker.js';
const ORIGIN='https://www.studiosb6l.com';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Credentials':'true','Vary':'Origin'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
async function dispatch(request,env={},ctx){
  const path=new URL(request.url).pathname;
  // Private generated Stems assets are only read through stemsRoutes.
  if(path===LOCAL_ASSETS.slice(0,-1)||path.startsWith(LOCAL_ASSETS)||path===STUDIO_ASSET_PREFIX.slice(0,-1)||path.startsWith(STUDIO_ASSET_PREFIX))return reply(404,{error:'Not found'});
  // Founder suspension: reject storage routes before auth, body parsing or bindings.
  if(/^\/api\/(?:storage|uploads?|files|tracks|downloads?)(?:\/|$)/i.test(path)||/^\/api\/(?:artist|artists|profiles)\/(?:apply|uploads?|files|tracks|media)(?:\/|$)/i.test(path))
    return reply(503,{success:false,error:'File storage is suspended',code:'R2_SUSPENDED'});
  if(path==='/api/storage-status'&&request.method==='GET')
    return reply(200,{r2Enabled:false,uploadsEnabled:false,downloadsEnabled:false,reason:'founder_suspension'});
  // Preview blocks all mutations, including signed webhooks, even if a base
  // configuration unexpectedly supplies production bindings or secrets.
  if(env.PREVIEW_ISOLATED==='true'){
    if(path==='/health'&&request.method==='GET')return reply(200,{ok:true,service:'studiosb6l-artists-api',environment:'preview',operationsEnabled:false});
    return reply(503,{success:false,error:'Preview operations are disabled'});
  }
  if(path==='/api/studio-seal/status'&&request.method==='GET'){
    const limited=await checkAuthRate(request,env,'studio-seal-status');
    if(limited)return reply(limited,{ok:false,ready:false});
    const ready=await sealKeyReady(env);
    const publicKey=await sealPublicKey(env);
    return reply(ready?200:503,{ok:ready,ready,...(publicKey?{publicKey}:{})});
  }
  if(path==='/api/studio-seal/issue'){
    if(request.method!=='POST')return reply(405,{ok:false,error:'Method not allowed'});
    const origin=request.headers.get('Origin');
    if(origin&&!trustedAuthOrigin(origin))return reply(403,{ok:false,error:'Forbidden'});
    const limited=await checkAuthRate(request,env,'studio-seal');
    if(limited)return reply(limited,{ok:false,error:limited===429?'Too many seal requests':'Seal service unavailable'});
    const length=Number(request.headers.get('Content-Length')||0);
    if(length>4096)return reply(413,{ok:false,error:'Seal request too large'});
    let input;
    try{
      const reader=request.body?.getReader();if(!reader)return reply(400,{ok:false,error:'Invalid seal request'});
      const chunks=[];let total=0;
      for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;
        if(total>4096){await reader.cancel();return reply(413,{ok:false,error:'Seal request too large'});}chunks.push(value);}
      const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      input=JSON.parse(new TextDecoder().decode(bytes));
    }catch{return reply(400,{ok:false,error:'Invalid seal request'});}
    if(!sealInputValid(input))return reply(400,{ok:false,error:'Invalid seal request'});
    const session=await resolveSession(request,env);
    if(!session)return reply(401,{ok:false,error:'Sign in required'});
    const owner=await verifiedStudioOwner(session,env);
    const available=await studioAccountAvailability(env,session,{owner});
    if(!available.includes(input.tool==='mesa'?'stems':'label'))return reply(403,{ok:false,error:'Access to this studio is not available'});
    if(typeof env.B6L_SEAL_PRIVATE_KEY_PKCS8!=='string'||!env.B6L_SEAL_PRIVATE_KEY_PKCS8)return reply(503,{ok:false,error:'The B6L seal signing key is not configured'});
    try{return reply(201,{ok:true,receipt:await issueStudioSeal(env,input)});}
    catch{return reply(503,{ok:false,error:'The B6L seal could not be issued'});}
  }
  if(['/administracao','/administracao/'].includes(path)&&request.method==='GET')return ownerPortal(env);
  if(['/administracao/visitas','/administracao/visitas/'].includes(path)){
    if(request.method!=='GET')return reply(405,{error:'Method not allowed'});
    if(env.STOP_SERVICE==='true'||env.OWNER_ADMIN_ENABLED!=='true')return reply(503,{error:'Unavailable'});
    const origin=request.headers.get('Origin');
    if(origin&&!trustedAuthOrigin(origin))return reply(403,{error:'Forbidden'});
    const session=await resolveSession(request,env);
    if(!authorize(session,'admin:read'))return reply(403,{error:'Forbidden'});
    return ownerTrafficPanel(env);
  }
  if(['/api/admin/finance','/administracao/financas/'].includes(path)){
    if(request.method!=='GET')return reply(405,{error:'Method not allowed'});
    const origin=request.headers.get('Origin');
    if(origin&&!trustedAuthOrigin(origin))return reply(403,{error:'Forbidden'});
    const session=await resolveSession(request,env);
    if(!authorize(session,'admin:read'))return reply(403,{error:'Forbidden'});
    // No trusted live ledger adapter yet: never fabricate financial figures.
    const now=Date.now();
    const monthStart=Date.UTC(new Date(now).getUTCFullYear(),new Date(now).getUTCMonth(),1);
    let admission={status:'unavailable'};
    if(env.DB&&env.PAYHIP_ACTIVATION_VERIFIED==='true'){
      try{
        const row=await env.DB.prepare('SELECT COUNT(*) AS total_count, COUNT(CASE WHEN revoked_at IS NULL THEN 1 END) AS paid_count, COUNT(CASE WHEN revoked_at IS NOT NULL THEN 1 END) AS revoked_count FROM payhip_admission_payments WHERE paid_at>=? AND paid_at<=?').bind(monthStart,now).first();
        const count=row?.paid_count;
        if([count,row?.total_count,row?.revoked_count].every(v=>Number.isSafeInteger(v)&&v>=0&&Number.isSafeInteger(v*299))&&count+row.revoked_count===row.total_count)
          admission={status:'recorded',currency:'EUR',periodStart:monthStart,observedAt:now,activeAdmissionCount:count,recordedAdmissionCount:row.total_count,revokedAdmissionCount:row.revoked_count,revokedAdmissionCents:row.revoked_count*299,grossAdmissionCents:count*299,scope:'recorded admission cohort by payment month; revocations may occur later; excludes fees, other sales and settlement'};
      }catch{/* Missing database or schema must not be reported as zero. */}
    }
    // Read existing verified quota windows; ceiling is a policy cap, not the provider limit.
    let quotaWindows=[];
    try{
      const result=await env.DB.prepare('SELECT service, window_id, used, reserved, ceiling, observed_at, expires_at, verified, stopped FROM hive_quota_windows WHERE expires_at>? ORDER BY service, window_id LIMIT 100').bind(now).all();
      quotaWindows=(result.results||[]).map(q=>{
        const valid=q.verified===1&&Number.isSafeInteger(q.observed_at)&&q.observed_at<=now&&now-q.observed_at<=300000&&[q.used,q.reserved,q.ceiling].every(v=>Number.isSafeInteger(v)&&v>=0)&&q.ceiling>0&&Number.isSafeInteger(q.used+q.reserved);
        return {service:q.service,windowId:q.window_id,status:valid?'verified':'unavailable',...(valid?{used:q.used,reserved:q.reserved,ceiling:q.ceiling,observedAt:q.observed_at,stopped:q.stopped!==0}:{})};
      });
    }catch{/* No verified quota windows available. */}
    const ledger=await readVerifiedFinanceLedger(env.DB,now);
    if(ledger&&env.STOP_SERVICE==='true')ledger.stopped=true;
    const history=await readFinanceHistory(env.DB,now);
    const settlements=await readRecordedSettlements(env.DB,monthStart);
    const snapshot={...privateFinanceSnapshot(session,{now,ledger}),admission,quotaWindows,history,settlements,stopService:env.STOP_SERVICE==='true'};
    return path==='/administracao/financas/'?financeOwnerPanel(snapshot):reply(200,snapshot);
  }
  if(['/api/admin/marketing','/administracao/marketing/'].includes(path)){
    if(request.method!=='GET')return reply(405,{error:'Method not allowed'});
    const origin=request.headers.get('Origin');
    if(origin&&!trustedAuthOrigin(origin))return reply(403,{error:'Forbidden'});
    const session=await resolveSession(request,env);
    if(!authorize(session,'admin:read'))return reply(403,{error:'Forbidden'});
    const dashboard=buildMarketingDashboard(marketingMarkets,marketingCampaigns,marketingCopy);
    if(path==='/administracao/marketing/'){
      const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const rows=dashboard.countries.map(c=>'<tr><td>'+escape(c.country)+'</td><td>'+escape(c.plannedDrafts)+'</td><td>Por validar</td></tr>').join('');
      return new Response('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Marketing | STUDIOSB6L</title><style>body{background:#101827;color:#eee;font:16px system-ui;margin:24px}main{max-width:900px;margin:auto}h1,a{color:#e1bf78}table{width:100%;border-collapse:collapse}td,th{padding:12px;border-bottom:1px solid #75623b;text-align:left}</style><main><a href="/administracao/">Administração</a><h1>Marketing internacional</h1><p>Modo planeamento · Publicação e despesas desativadas</p><h2>'+escape(dashboard.plannedDrafts)+' propostas de campanhas</h2><table><thead><tr><th>País</th><th>Propostas</th><th>Estado</th></tr></thead><tbody>'+rows+'</tbody></table><p>Visitas, registos, subscrições e receitas: dados ainda indisponíveis.</p></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
    }
    return new Response(JSON.stringify(dashboard),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path.startsWith('/api/admin/'))return ownerAuth(request,env,ctx);
  if(['/ajuda','/ajuda/'].includes(path)&&request.method==='GET'){
    const session=env.SUPPORT_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'?await resolveSession(request,env):null;
    return supportPortal({showAssistant:authorize(session,'support:create'),lang:new URL(request.url).searchParams.get('lang')||'en'});
  }
  if(path.startsWith('/api/support/'))return supportApi(request,env,ctx);
  if(path==='/api/billing/payhip/webhook')return payhipWebhook(request,env);
  if(path==='/api/billing/stripe/music/webhook')return stripeMusicApi(request,env);
  if(path===SUBSCRIPTION_ACCOUNT_PATH)return subscriptionAccountApi(request,env);
  if(path===MANAGED_SUBSCRIPTION_CHECKOUT||path===MANAGED_SUBSCRIPTION_WEBHOOK)return managedSubscriptionApi(request,env,{},ctx);
  if(path.startsWith('/api/billing/stripe/'))return reply(404,{error:'Not found'});
  if(isLocalTrialPath(path))return mesaLocalTrial(request,env);
  const origin=request.headers.get('Origin');
  if(origin&&!trustedAuthOrigin(origin))return reply(403,{error:'Forbidden'});
  if(env.STOP_SERVICE==='true')return reply(503,{error:'Serviço suspenso'});
  if(['/api/shop/checkout','/api/shop/orders'].includes(path))return stripeMusicApi(request,env);
  if(path==='/api/shop/quote'){
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Origin':authResponseOrigin(request),'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
    const response=await musicStoreQuoteApi(request);
    response.headers.set('Access-Control-Allow-Origin',authResponseOrigin(request));
    response.headers.set('Vary','Origin');
    return response;
  }
  if(path.startsWith('/api/stems/')||path.startsWith('/estudio/stems/')||path==='/administracao/painel-audio/')return stemsRoutes(request,env);
  if(path.startsWith('/estudio/'))return studioMedia(request,env);
  // Fail closed until trusted paid membership and provider availability adapters are wired.
  if(path==='/api/transmissions/status')return transmissionStatusApi(request,env);
  if(path.startsWith('/api/ambassador/'))return ambassadorApi(request,env);
  if(['/administracao/convites/','/ambassador/'].includes(path)&&request.method==='GET'){
    if(env.AMBASSADOR_ENABLED!=='true')return reply(503,{error:'Convites em preparação.'});
    const admin=path==='/administracao/convites/';
    if(admin){
      const session=await resolveSession(request,env);
      if(!session)return Response.redirect(new URL('/administracao/',request.url).href,302);
      if(!authorize(session,'admin:read'))return reply(403,{error:'Forbidden'});
    }
    return ambassadorPortal({admin});
  }
  if(path===VOCALIST_OPPORTUNITIES||path===VOCALIST_APPLICATIONS||path===LEGACY_APPLICATION)return vocalistOpportunities(request,env);
  if(path==='/api/hive/opportunities')return privateOpportunityApi(request,env);
  if(path.startsWith('/api/interests/')||path==='/interests/')return interestsApi(request,env);
  if(path.startsWith('/api/inbox/'))return privateInboxApi(request,env);
  if(path==='/mensagens/'&&request.method==='GET'){
    if(env.PRIVATE_INBOX_ENABLED!=='true')return reply(503,{error:'Mensagens em preparação.'});
    const session=await resolveSession(request,env);
    if(!authorize(session,'profile:read'))return Response.redirect(new URL('/conta/',request.url).href,302);
    if(new URL(request.url).searchParams.has('opportunity')&&(session.role==='visitor'||!(await loadPaidMembership(session.userId,env))?.paymentVerified))return reply(403,{error:'Subscrição ativa necessária.'});
    return privateInboxPortal();
  }
  if(path==='/pedidos/'&&request.method==='GET'){
    const session=await resolveSession(request,env);
    if(!authorize(session,'profile:read'))return Response.redirect(new URL('/conta/',request.url).href,302);
    return professionalProfilesApi(new Request(new URL('/api/profiles/requests/page',request.url),{headers:request.headers}),env,ctx);
  }
  if(path.startsWith('/api/profiles/'))return professionalProfilesApi(request,env,ctx);
  if(['/perfis/editar/','/perfis/revisao/'].includes(path)&&request.method==='GET'){
    if(env.PROFESSIONAL_PROFILES_ENABLED!=='true')return reply(503,{error:'Perfis profissionais em preparação.'});
    const session=await resolveSession(request,env),admin=path==='/perfis/revisao/';
    if(!session)return Response.redirect(new URL('/conta/'+new URL(request.url).search,request.url).href,302);
    if(!authorize(session,admin?'applications:review':'profile:edit'))return reply(403,{error:'Forbidden'});
    return professionalProfilePortal({admin,inboxEnabled:env.PRIVATE_INBOX_ENABLED==='true'});
  }
  if(['/conta','/conta/'].includes(path)&&request.method==='GET'){
    const readiness=await authReadiness(env);
    return accountPortal({...env,RUNTIME_READY:readiness.enabled,REGISTRATION_READY:readiness.enabled&&registrationConfigured(env),PROFESSIONAL_FREE_PUBLIC:professionalAdmissionWaiverOpen(env)&&env.PROFESSIONAL_ADMISSION_FREE_PUBLIC==='true',VISITOR_READY:readiness.enabled&&visitorRegistrationConfigured(env),PROFILE_AREA:Object.hasOwn(SECTORS,new URL(request.url).searchParams.get('area'))?new URL(request.url).searchParams.get('area'):''});
  }
  if(path==='/api/auth/status'&&request.method==='GET'){
    const limited=await checkAuthRate(request,env);
    if(limited)return reply(limited,{success:false,error:'Service unavailable'});
    const readiness=await authReadiness(env);
    return reply(200,{success:true,...readiness,registrationEnabled:readiness.enabled&&registrationConfigured(env),professionalRegistrationFree:readiness.enabled&&registrationConfigured(env)&&professionalAdmissionWaiverOpen(env)&&env.PROFESSIONAL_ADMISSION_FREE_PUBLIC==='true',visitorRegistrationEnabled:readiness.enabled&&visitorRegistrationConfigured(env),profilesEnabled:env.PROFESSIONAL_PROFILES_ENABLED==='true'});
  }
  if(path==='/api/auth/account-overview'&&request.method==='GET'){
    const url=new URL(request.url),origin=request.headers.get('Origin');
    if(url.origin!==ACCOUNT_ORIGIN||(origin&&origin!==ACCOUNT_ORIGIN))return reply(403,{success:false});
    const session=await resolveSession(request,env);
    if(!session)return reply(401,{success:false});
    if(session.role==='visitor')return reply(200,{success:true,plan:'VISITOR',tools:[]});
    const owner=await verifiedStudioOwner(session,env);
    const paid=owner?null:await loadPaidMembership(session.userId,env);
    const ambassador=!(owner||paid)&&await loadActiveAmbassadorGrant(env,session.userId);
    const tools=await studioAccountAvailability(env,session,{owner}).catch(()=>[]);
    return reply(200,{success:true,plan:owner?'ADMIN':paid?.plan??(ambassador?'AMBASSADOR':null),tools});
  }
  if(path==='/api/auth/session'&&request.method==='GET'){
    const session=await resolveSession(request,env);
    return session?reply(200,{success:true,user:{id:session.userId,role:session.role}}):reply(401,{success:false,error:'Unauthorized'});
  }
  if(path==='/health'&&request.method==='GET')return reply(200,{ok:true,service:'studiosb6l-artists-api'});
  if(path.startsWith('/api/auth/')){
    if(!['/api/auth/login','/api/auth/logout','/api/auth/register','/api/auth/verify-email','/api/auth/resume-admission'].includes(path))return reply(404,{error:'Not found'});
    if(request.method==='OPTIONS'){
      if(!trustedAuthOrigin(origin))return reply(403,{error:'Forbidden'});
      return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Origin':authResponseOrigin(request),'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
    }
    if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
    if(path==='/api/auth/login'){
      const limited=await checkAuthRate(request,env);
      if(limited)return reply(limited,{success:false,error:limited===429?'Too many attempts':'Login unavailable'});
      if(!(await authReadiness(env)).enabled)return reply(503,{success:false,error:'Login unavailable'});
      return login(request,{...env,RATE_LIMIT_VERIFIED:'true'});
    }
    if(path==='/api/auth/logout')return logout.fetch(request,env);
    return accountRegistration(request,env);
  }
  return applications.fetch(request,env);
}
export default {async fetch(request,env={},ctx){
 let response;
 try{response=await dispatch(request,env,ctx);}catch{response=reply(503,{error:'Service unavailable'});}
 const path=new URL(request.url).pathname;
 if(response.status>=500&&env.PREVIEW_ISOLATED!=='true'&&env.STOP_SERVICE!=='true'&&['/api/auth/login','/api/auth/register','/api/auth/verify-email','/api/billing/payhip/webhook','/api/support/tickets'].includes(path)){
  const pending=queueIncident(env,ctx,'service-error');
  if(!ctx?.waitUntil)await pending;
 }
 return response;
}};
