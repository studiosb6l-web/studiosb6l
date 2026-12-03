import {checkAuthRate} from './auth-readiness.mjs';
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {effectiveProfilePlan} from './professional-profile-matching.mjs';

const listingKey=/^(?:official-[a-z0-9-]{5,100}|jobtech-\d{1,20}|direct:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});

// Project at the publishing boundary. Never ship description or sourceURL to the browser.
export function publicOpportunityPreview(value,now=Date.now()){
 if(value?.verified!==true||typeof value.id!=='string'||!listingKey.test(value.id)||!(Date.parse(value.expiresAt)>now))return null;
 const {id,title,role,country,countryCode,city,category,source,expiresAt,deadlineDate}=value;
 if(![title,country,source].every(x=>typeof x==='string'&&x.trim()))return null;
 return {id,title,role,country,countryCode,city,category,source,expiresAt,deadlineDate,verified:true,url:'/oportunidades/ver/?id='+encodeURIComponent(id)};
}

async function eligible(accountId,env,now){
 const recorded=await loadPaidMembership(accountId,env,now);
 if(recorded?.paymentVerified===true&&['PRO','PRO_BUSINESS'].includes(recorded.plan))return true;
 if(env.PAID_SUBSCRIPTIONS_VERIFIED!=='true')return false;
 // Intermédio sits above PRO. Only use real, unrevoked admission and a recorded entitlement.
 const legacy=await env.DB.prepare(
  'SELECT e.plan,e.provider_reference,e.verified_at,e.expires_at,e.revoked_at FROM professional_entitlements e JOIN accounts a ON a.id=e.account_id JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL LIMIT 1'
 ).bind(accountId).first();
 return effectiveProfilePlan(legacy,now)==='master_pro';
}

export async function memberOpportunityDetail(request,env={}){
 if(request.method!=='GET')return reply(405,{error:'Método não permitido.'});
 if(env.MEMBER_OPPORTUNITY_DETAILS_ENABLED!=='true'||env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true'||!env.DB)return reply(503,{error:'Consulta reservada ainda indisponível.'});
 const rate=await checkAuthRate(request,env);
 if(rate)return reply(rate,{error:'Consulta temporariamente indisponível.'});
 const id=new URL(request.url).searchParams.get('id')||'';
 if(!listingKey.test(id))return reply(404,{error:'Anúncio indisponível.'});
 const session=await resolveSession(request,env);
 if(!session)return reply(401,{error:'Inicia sessão para consultar o anúncio completo.'});
 if(!authorize(session,'profile:read'))return reply(403,{error:'É necessária entrada profissional paga e subscrição ativa.'});
 const now=Date.now();
 try{
  if(!await eligible(session.userId,env,now))return reply(403,{error:'É necessária entrada profissional paga e subscrição ativa.'});
  const found=await env.DB.prepare('SELECT detail,source_url FROM member_opportunity_details WHERE id=? AND approved=1 AND expires_at>? LIMIT 1').bind(id,now).first();
  if(!found)return reply(404,{error:'Anúncio indisponível.'});
  const link=found.source_url?new URL(found.source_url):null;
  if(link&&(link.protocol!=='https:'||link.username||link.password||link.port))return reply(404,{error:'Anúncio indisponível.'});
  return reply(200,{id,detail:found.detail,...(link?{sourceUrl:link.href}:{})});
 }catch{return reply(503,{error:'Não foi possível validar o acesso ao anúncio.'});}
}
