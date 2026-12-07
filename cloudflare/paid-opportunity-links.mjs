import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';

export const PAID_OPPORTUNITY_PATH='/oportunidades/link/';
const plans=new Set(['PRO','MASTER_PRO','PRO_BUSINESS']);
const responseHeaders={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(status,message)=>new Response(message,{status,headers:{...responseHeaders,'Content-Type':'text/plain; charset=utf-8'}});
export async function paidOpportunityLink(request,env={},deps={}){
 const u=new URL(request.url);
 if(u.origin!==ACCOUNT_ORIGIN||u.pathname!==PAID_OPPORTUNITY_PATH)return reply(404,'Anúncio indisponível.');
 if(request.method!=='GET')return reply(405,'Método não permitido.');
 if(env.OPPORTUNITY_LINKS_ENABLED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!env.DB)return reply(503,'Links temporariamente indisponíveis.');
 const id=u.searchParams.get('id');
 if([...u.searchParams].length!==1||!/^(?:jobtech-\d{1,20}|official-[a-z0-9-]{5,100})$/.test(id||''))return reply(404,'Anúncio indisponível.');
 try{
  const session=await (deps.resolveSession||resolveSession)(request,env);
  if(!session)return new Response(null,{status:303,headers:{...responseHeaders,Location:ACCOUNT_ORIGIN+'/conta/'}});
  if(!authorize(session,'profile:read')||['owner','visitor'].includes(session.role))return reply(403,'Disponível com uma subscrição PRO ou superior.');
  const now=Date.now();
  const membership=await (deps.loadPaidMembership||loadPaidMembership)(session.userId,env,now);
  if(!membership?.paymentVerified||membership.disabled!==false||!plans.has(membership.plan)||!(membership.paidUntil>now))return reply(403,'Disponível com uma subscrição PRO ou superior.');
  const row=await env.DB.prepare('SELECT source_url,source_origin FROM paid_opportunity_links WHERE id=? AND expires_at>? LIMIT 1').bind(id,now).first();
  if(!row||typeof row.source_url!=='string'||row.source_url.length>2048)return reply(404,'Anúncio indisponível.');
  const target=new URL(row.source_url);
  if(target.protocol!=='https:'||target.username||target.password||target.origin!==row.source_origin)return reply(404,'Anúncio indisponível.');
  return new Response(null,{status:303,headers:{...responseHeaders,Location:target.href}});
 }catch{return reply(503,'Links temporariamente indisponíveis.');}
}
