import {checkAuthRate} from './auth-readiness.mjs';
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {effectiveProfilePlan} from './professional-profile-matching.mjs';

const listingKey=/^(?:official-[a-z0-9-]{5,100}|jobtech-\d{1,20}|direct:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});

const string=(v,n=240)=>typeof v==='string'?v.trim().slice(0,n):'';
const visit=url=>{
 try{const u=new URL(url);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password?u:null;}catch{return null;}
};
function featureBrand(value,origin){
 const disney=['www.disneycareers.com','join.disneycareers.com','jobs.disneycareers.com'];
 const warner=['careers.wbd.com','www.wmg.com'];
 const hollywood=['hollywood','west hollywood','north hollywood','los angeles','burbank'];
 if(disney.includes(origin)&&/\bdisney\b/i.test(value.source))return 'Disney';
 if(warner.includes(origin)&&/\bwarner\b/i.test(value.source))return 'Warner';
 if(value.countryCode==='US'&&hollywood.includes(value.city.toLowerCase()))return 'Hollywood';
 return '';
}
// Public projection is explicit. Never copy a nested object or the source URL/description.
export function publicOpportunityPreview(value,now=Date.now()){
 if(value?.verified!==true||typeof value.id!=='string'||!listingKey.test(value.id)||!(Date.parse(value.expiresAt)>now))return null;
 const id=value.id,title=string(value.title),country=string(value.country),source=string(value.source);
 const city=string(value.city),role=string(value.role),countryCode=string(value.countryCode,2);
 const category=string(value.category,50),expiresAt=new Date(value.expiresAt).toISOString();
 const deadlineDate=typeof value.deadlineDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value.deadlineDate)?value.deadlineDate:undefined;
 if(!title||!country||!source)return null;
 const display={id,title,role,country,countryCode,city,category,source,expiresAt,deadlineDate};
 const brand=featureBrand(display,visit(value.sourceUrl)?.hostname);
 return {...display,verified:true,memberAccess:'pro',...(brand?{featureBrand:brand}:{}),url:'/oportunidades/ver/?id='+encodeURIComponent(id)};
}

// Preparation only. No file write, D1 mutation, public readiness marker or network side effect.
export function splitApprovedExternalListings({items,sources,now=Date.now()}){
 if(!Array.isArray(items)||!Array.isArray(sources)||items.length>100)throw Error('Invalid approved snapshot');
 const previews=[],privateRecords=[],seen=new Set();
 for(const item of items){
  const preview=publicOpportunityPreview(item,now);
  const target=visit(item?.sourceUrl),details=typeof item?.description==='string'?item.description.trim():'';
  if(!preview||preview.id.startsWith('direct:')||seen.has(preview.id)||!target||!details||details.length>6000||
   !sources.some(s=>s.authorized===true&&s.name===item.source&&s.origin===target.origin))throw Error('Cannot stage unverified or incomplete listing');
  seen.add(preview.id);
  previews.push(preview);
  privateRecords.push({id:preview.id,detail:details,source_url:target.href,approved:1,expires_at:Date.parse(preview.expiresAt)});
 }
 return {previews,privateRecords};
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


const escape=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export async function memberOpportunityPage(request,env={}){
 const result=await memberOpportunityDetail(request,env);
 const data=await result.json();
 const id=new URL(request.url).searchParams.get('id')||'';
 const sameOrigin='/oportunidades/membro/?id='+encodeURIComponent(listingKey.test(id)?id:'');
 const wrongSession=result.status===401;
 const status=wrongSession||result.status===403?200:result.status;
 const heading=result.ok?'Anúncio completo':'Acesso ao anúncio';
 const retry=wrongSession?'<p><a href="/conta/" target="_blank" rel="noopener noreferrer">Abrir a minha conta</a></p><p><a href="'+sameOrigin+'">Voltar a verificar o acesso</a></p>':'';
 const details=result.ok?'<p class="details">'+escape(data.detail)+'</p>'+(data.sourceUrl?'<p><a href="'+escape(data.sourceUrl)+'" rel="noopener noreferrer">Consultar candidatura oficial</a></p>':''):'<p>'+escape(data.error)+'</p>'+retry;
 return new Response('<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+heading+' | STUDIOSB6L</title><style>body{margin:0;background:#0a1019;color:#f5f0e7;font:17px/1.65 system-ui}main{max-width:680px;margin:auto;padding:28px 20px}a,h1{color:#f0d091}.details{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><main><h1>'+heading+'</h1>'+details+'</main></body></html>',{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer'}});
}
