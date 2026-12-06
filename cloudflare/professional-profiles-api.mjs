import {normalizeAuthorizedFeed} from './professional-opportunity-ingestion.mjs';
import {selectProfessionalOpportunities,commercialOpportunitySummary} from './professional-opportunity-delivery.mjs';
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {trustedAuthOrigin,authResponseOrigin} from './auth-origins.mjs';
import {professionalRequestsPortal} from './professional-profile-portal.mjs';
import {validateProfile,publicProfile,SECTORS,SERVICES} from './professional-profile-schema.mjs';
import {loadProfessionalMembership} from './professional-membership.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {applicationDraftPage,buildApplicationDraft,canPrepareApplication} from './application-draft.mjs';
import {applicationInput,applicationMessage,applicationReviewMatches,canSendApplication,reviewSeal} from './application-send.mjs';
import {privateInboxApi} from './private-inbox-api.mjs';
import {effectivePlan} from './ambassador-session-policy.mjs';
import {effectiveProfilePlan,rankProfessionalProfiles,countryKey} from './professional-profile-matching.mjs';
const directId=value=>typeof value==='string'&&/^direct:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const directFields=['title','sector','service','specialty','country','city','workMode','paymentType','budget','deadline','description','languages','rightsConfirmed','acceptReplies'];
export function validateDirectRequest(value,now=Date.now()){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!directFields.includes(k)))return null;
 const data={};
 for(const [key,min,max]of [['title',8,160],['specialty',2,160],['country',2,100],['city',0,100],['budget',2,120],['description',30,1800]]){
  const text=typeof value[key]==='string'?value[key].trim():null;
  if(text===null||text.length<min||text.length>max||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)||/https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(text))return null;
  data[key]=text;
 }
 if(!Object.hasOwn(SECTORS,value.sector)||!Object.hasOwn(SERVICES,value.service)||!['remote','onsite','both'].includes(value.workMode)||!['paid','unpaid','royalties'].includes(value.paymentType)||value.rightsConfirmed!==true||value.acceptReplies!==true)return null;
 if(value.workMode!=='remote'&&!data.city)return null;
 if(typeof value.deadline!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.deadline))return null;
 const expiresAt=Date.parse(value.deadline+'T23:59:59Z');
 if(!Number.isFinite(expiresAt)||new Date(expiresAt).toISOString().slice(0,10)!==value.deadline||expiresAt<=now||expiresAt>now+90*86400000)return null;
 if(!Array.isArray(value.languages)||value.languages.length>10||value.languages.some(l=>typeof l!=='string'||! /^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/.test(l)))return null;
 return {...data,sector:value.sector,service:value.service,workMode:value.workMode,paymentType:value.paymentType,deadline:value.deadline,expiresAt,languages:[...new Set(value.languages)],rightsConfirmed:true,acceptReplies:true};
}
function publicDirectRequest(row){
 return {id:row.id,title:row.title,description:row.description,country:row.country,city:row.city,role:row.specialty,sector:row.sector,category:'contratacao',workMode:row.workMode,paymentType:row.paymentType,budget:row.budget,deadlineDate:row.deadline,expiresAt:new Date(row.expiresAt).toISOString(),languages:row.languages,source:'STUDIOSB6L — pedido direto revisto',verified:row.status==='verified',approved:row.status==='verified',profileId:row.profileId,url:'/oportunidades/ver/?id='+encodeURIComponent(row.id)};
}
async function directRequestFeed(request,env,ctx){
 const reply=(body,status=200)=>response(request,body,status,false);
 if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true')return reply({error:'Oportunidades em preparação.'},503);
 const key=new Request(new URL('/api/profiles/requests/public',request.url)),cache=globalThis.caches?.default;
 try{
  if(cache){const hit=await cache.match(key);if(hit){const result=new Response(hit.body,hit);result.headers.set('Access-Control-Allow-Origin',authResponseOrigin(request));return result;}}
  const limited=await checkAuthRate(request,env);if(limited)return reply({error:'Aguarda antes de tentar novamente.'},limited);
  const rows=await env.DB.prepare("SELECT o.data FROM verified_professional_opportunities o JOIN accounts a ON a.id=json_extract(o.data,'$.ownerAccountId') JOIN professional_profiles p ON p.id=json_extract(o.data,'$.profileId') JOIN professional_publications pub ON pub.profile_id=p.id WHERE o.id LIKE 'direct:%' AND o.expires_at>? AND json_extract(o.data,'$.status')='verified' AND a.verified=1 AND a.disabled=0 AND p.blocked=0 AND p.account_id=a.id AND pub.account_id=a.id ORDER BY o.expires_at LIMIT 100").bind(Date.now()).all();
  const items=(rows.results||[]).flatMap(row=>{try{const r=JSON.parse(row.data);return r.direct===true&&r.sourceAuthorized===true&&r.public===true?[publicDirectRequest(r)]:[];}catch{return [];}});
  const result=reply({success:true,items});result.headers.set('Cache-Control','public, max-age=300');
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));return result;
 }catch{return reply({error:'Oportunidades temporariamente indisponíveis.'},503);}
}
async function directRequests(request,env,session,reply){
 if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true'||env.PRIVATE_INBOX_ENABLED!=='true')return reply({error:'Pedidos e respostas internas em preparação.'},503);
 const db=env.DB,path=new URL(request.url).pathname,now=Date.now();
 if(!await db.prepare('SELECT id FROM accounts WHERE id=? AND role=? AND verified=1 AND disabled=0').bind(session.userId,session.role).first())return reply({error:'Sessão necessária.'},401);
 const admin=path.startsWith('/api/profiles/admin/requests');
 if(admin&&!authorize(session,'applications:review'))return reply({error:'Revisão reservada ao administrador com MFA.'},403);
 if(path==='/api/profiles/requests/page'&&request.method==='GET')return professionalRequestsPortal({admin:authorize(session,'applications:review')});
 if(path==='/api/profiles/requests'&&request.method==='GET'){
  const rows=await db.prepare("SELECT data FROM verified_professional_opportunities WHERE id LIKE 'direct:%' AND json_extract(data,'$.ownerAccountId')=? ORDER BY expires_at DESC LIMIT 20").bind(session.userId).all();
  return reply({success:true,items:(rows.results||[]).map(r=>{const d=JSON.parse(r.data);return {...publicDirectRequest(d),status:d.status,revision:d.revision};})});
 }
 if(path==='/api/profiles/admin/requests'&&request.method==='GET'){
  const rows=await db.prepare("SELECT data FROM verified_professional_opportunities WHERE id LIKE 'direct:%' AND expires_at>? AND json_extract(data,'$.status')='pending' ORDER BY expires_at LIMIT 50").bind(now).all();
  return reply({success:true,items:(rows.results||[]).map(r=>{const d=JSON.parse(r.data);return {...publicDirectRequest(d),status:d.status,revision:d.revision};})});
 }
 if(request.method!=='POST')return reply({error:'Not found'},404);
 const body=await input(request);if(!body||typeof body!=='object'||Array.isArray(body)||!directId(body.id))return reply({error:'Pedido inválido.'},400);
 if(path==='/api/profiles/requests'){
  if(!authorize(session,'profile:edit'))return reply({error:'Forbidden'},403);
  if(Object.keys(body).some(k=>!['id','request'].includes(k)))return reply({error:'Pedido inválido.'},400);
  const data=validateDirectRequest(body.request,now);if(!data)return reply({error:'Verifica os campos, prazo (até 90 dias), remuneração e autorizações. Mantém contactos e ligações fora da descrição.'},400);
  const prior=await db.prepare('SELECT data FROM verified_professional_opportunities WHERE id=?').bind(body.id).first();
  if(prior){const stored=JSON.parse(prior.data);return stored.ownerAccountId===session.userId&&JSON.stringify(stored.submitted)===JSON.stringify(data)?reply({success:true,id:body.id,status:stored.status}):reply({error:'Identificador já utilizado.'},409);}
  const profile=await db.prepare('SELECT p.id FROM professional_profiles p JOIN professional_publications pub ON pub.profile_id=p.id WHERE p.account_id=? AND p.blocked=0 AND pub.account_id=p.account_id').bind(session.userId).first();
  if(!profile)return reply({error:'Publica primeiro a tua ficha profissional para receber respostas internas.'},409);
  if(!await reserve(db))return reply({error:'Limite diário atingido.'},429);
  const record={...data,id:body.id,direct:true,ownerAccountId:session.userId,profileId:profile.id,submitted:data,type:'request',url:'https://www.studiosb6l.com/oportunidades/ver/?id='+encodeURIComponent(body.id),sectors:[data.sector],services:[data.service],opportunityTypes:['request','contratacao'],remote:data.workMode!=='onsite',public:true,status:'pending',sourceAuthorized:false,revision:1,createdAt:now};
  const payload=JSON.stringify(record);if(payload.length>6000)return reply({error:'Reduz o tamanho da descrição.'},400);
  const results=await db.batch([
   db.prepare("INSERT INTO verified_professional_opportunities(id,data,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM verified_professional_opportunities)<5000 AND (SELECT COUNT(*) FROM verified_professional_opportunities WHERE id LIKE 'direct:%' AND expires_at>? AND json_extract(data,'$.ownerAccountId')=? AND json_extract(data,'$.status') IN ('pending','verified'))<5").bind(body.id,payload,data.expiresAt,now,session.userId),
   db.prepare('INSERT INTO inbox_preferences(account_id,receive_messages) SELECT ?,1 WHERE EXISTS(SELECT 1 FROM verified_professional_opportunities WHERE id=? AND data=?) ON CONFLICT(account_id) DO UPDATE SET receive_messages=1').bind(session.userId,body.id,payload)
  ]);
  return Number(results[0]?.meta?.changes)===1?reply({success:true,id:body.id,status:'pending'},201):reply({error:'Limite de cinco pedidos ativos ou capacidade atingida.'},429);
 }
 if(!['/api/profiles/requests/close','/api/profiles/admin/requests/review'].includes(path))return reply({error:'Not found'},404);
 const row=await db.prepare('SELECT data FROM verified_professional_opportunities WHERE id=?').bind(body.id).first();if(!row)return reply({error:'Pedido indisponível.'},404);
 const stored=JSON.parse(row.data);if(stored.direct!==true||(!admin&&stored.ownerAccountId!==session.userId))return reply({error:'Forbidden'},403);
 if(!Number.isSafeInteger(body.revision)||body.revision!==stored.revision)return reply({error:'O pedido mudou. Atualiza a lista.'},409);
 if(admin&&(!['approve','reject'].includes(body.decision)||stored.status!=='pending'||stored.expiresAt<=now))return reply({error:'Pedido indisponível para revisão.'},409);
 if(!await reserve(db))return reply({error:'Limite diário atingido.'},429);
 const next={...stored,status:admin?(body.decision==='approve'?'verified':'rejected'):'closed',sourceAuthorized:admin&&body.decision==='approve',revision:stored.revision+1,...(admin?{reviewedAt:now,reviewedBy:session.userId}:{})};
 const result=await db.prepare('UPDATE verified_professional_opportunities SET data=? WHERE id=? AND data=?').bind(JSON.stringify(next),body.id,row.data).run();
 if(Number(result?.meta?.changes)===1)try{await globalThis.caches?.default?.delete(new Request(new URL('/api/profiles/requests/public',request.url)));}catch{}
 return Number(result?.meta?.changes)===1?reply({success:true,status:next.status}):reply({error:'O pedido mudou. Atualiza a lista.'},409);
}
// Preserve the existing matching API's free/pro contract for every sector.
async function matchingPlan(accountId,env){
 const existing=await env.DB.prepare('SELECT plan,provider_reference,verified_at,expires_at,revoked_at FROM professional_entitlements WHERE account_id=?').bind(accountId).first();
 if(effectiveProfilePlan(existing)==='pro')return 'pro';
 const membership=await loadProfessionalMembership(accountId,env);
 if(membership?.paymentVerified===true&&membership.plan==='MASTER_PRO')return 'pro';
 const plan=effectivePlan(membership);
 return plan==='PRO'||plan==='PRO_BUSINESS'?'pro':'free';
}
async function allowedDraft(accountId,env,now){
 if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true')return false;
 if(env.APPLICATION_DRAFTS_ENABLED!=='true'){
  if(env.INTERMEDIATE_APPLICATIONS_ENABLED!=='true')return false;
  const membership=await loadPaidMembership(accountId,env,now);
  return membership?.paymentVerified===true&&membership.plan==='MASTER_PRO';
 }
 const legacy=await env.DB.prepare('SELECT plan,provider_reference,verified_at,expires_at,revoked_at FROM professional_entitlements WHERE account_id=?').bind(accountId).first();
 if(canPrepareApplication(effectiveProfilePlan(legacy,now),null))return true;
 return canPrepareApplication(null,await loadPaidMembership(accountId,env,now));
}
const applicationDestination=(db,id,now)=>db.prepare("SELECT o.data AS posting,pub.data AS organizer FROM verified_professional_opportunities o JOIN accounts a ON a.id=json_extract(o.data,'$.ownerAccountId') JOIN professional_profiles p ON p.id=json_extract(o.data,'$.profileId') JOIN professional_publications pub ON pub.profile_id=p.id WHERE o.id=? AND o.expires_at>? AND json_extract(o.data,'$.status')='verified' AND a.verified=1 AND a.disabled=0 AND p.blocked=0 AND p.account_id=a.id AND pub.account_id=a.id").bind(id,now).first();
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
function response(request,body,status=200,publicRead=false){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':publicRead&&status===200?'public, max-age=60':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':authResponseOrigin(request),'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});}
async function input(request){if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return null;const reader=request.body?.getReader();if(!reader)return null;const chunks=[];let length=0;for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>9000){await reader.cancel();return null;}chunks.push(value);}const bytes=new Uint8Array(length);let at=0;for(const v of chunks){bytes.set(v,at);at+=v.length;}try{return JSON.parse(new TextDecoder().decode(bytes));}catch{return null;}}
async function reserve(db){const day=new Date().toISOString().slice(0,10);const r=await db.prepare('INSERT INTO professional_write_budget(day,used) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<100').bind(day).run();return Number(r?.meta?.changes)===1;}
const publicQuery="SELECT p.profile_id,p.data,p.revision FROM professional_publications p JOIN accounts a ON a.id=p.account_id WHERE a.verified=1 AND a.disabled=0";
function decoded(row){try{const data=validateProfile(JSON.parse(row.data));return data?.publishConsent?publicProfile(row.profile_id,data):null;}catch{return null;}}
export async function professionalProfilesApi(request,env={},ctx){
 const url=new URL(request.url),path=url.pathname,reply=(b,s=200,p=false)=>response(request,b,s,p);
 if(env.PROFESSIONAL_PROFILES_ENABLED!=='true'||!env.DB)return reply({success:false,error:'Serviço de perfis ainda indisponível.'},503);
 if(request.method==='OPTIONS')return trustedAuthOrigin(request.headers.get('Origin'))?reply({success:true},200):reply({error:'Forbidden'},403);
 if(path==='/api/profiles/requests/public'&&request.method==='GET')return directRequestFeed(request,env,ctx);
 if(path==='/api/profiles/public'&&request.method==='GET'){
  try{
   const id=url.searchParams.get('id');if(id&&!validId(id))return reply({error:'Perfil inválido.'},400);
   const cache=globalThis.caches?.default,keyUrl=new URL('/api/profiles/public',url.origin);
   if(id)keyUrl.searchParams.set('id',id);else if(url.searchParams.get('showcase')==='1')keyUrl.searchParams.set('showcase','1');
   keyUrl.searchParams.set('origin',authResponseOrigin(request));const cacheKey=new Request(keyUrl.href);
   if(cache){const cached=await cache.match(cacheKey);if(cached)return cached;}
   const rate=await checkAuthRate(request,env);if(rate)return reply({error:'Consulta temporariamente limitada.'},rate);
   const publicReply=body=>{const result=reply(body,200,true);if(cache){const write=cache.put(cacheKey,result.clone()).catch(()=>{});if(ctx?.waitUntil)ctx.waitUntil(write);}return result;};
   if(id){const row=await env.DB.prepare(publicQuery+' AND p.profile_id=? LIMIT 1').bind(id).first();const profile=row&&decoded(row);return profile?publicReply({success:true,profile}):reply({error:'Perfil não publicado.'},404);}
   const rows=await env.DB.prepare(publicQuery+(url.searchParams.get('showcase')==='1'?' AND p.showcase=1':'')+' ORDER BY p.approved_at DESC LIMIT 135').all();
   const profiles=(rows.results||[]).map(decoded).filter(Boolean);
   return publicReply({success:true,profiles,artists:profiles.filter(p=>SECTORS[p.kind].person&&p.showcaseConsent&&p.photoUrl&&p.photoRights).map(p=>({...p,approved:true}))});
  }catch{return reply({error:'Não foi possível consultar os perfis.'},503);}
 }
 const limited=await checkAuthRate(request,env);if(limited)return reply({error:'Aguarda antes de tentar novamente.'},limited);
 const session=await resolveSession(request,env);if(!authorize(session,'profile:read'))return reply({error:'Sessão necessária.'},401);
 if(request.method==='POST'&&!trustedAuthOrigin(request.headers.get('Origin')))return reply({error:'Forbidden'},403);
 const db=env.DB;
 try{
  if(path.startsWith('/api/profiles/requests')||path.startsWith('/api/profiles/admin/requests'))return await directRequests(request,env,session,reply);
  if(path==='/api/profiles/application-draft'){
   if(request.method!=='GET')return reply({error:'Método não permitido.'},405);
   const id=url.searchParams.get('id'),now=Date.now();
   if(!directId(id))return reply({error:'Oportunidade inválida.'},400);
   if(!await allowedDraft(session.userId,env,now))return reply({error:'A preparação de candidaturas não está disponível nesta conta.'},403);
   const own=await db.prepare("SELECT p.data FROM professional_profiles p JOIN accounts a ON a.id=p.account_id WHERE p.account_id=? AND p.blocked=0 AND a.verified=1 AND a.disabled=0").bind(session.userId).first();
   if(!own)return reply({error:'Completa primeiro o teu perfil profissional.'},404);
   const row=await applicationDestination(db,id,now);
   const name=row&&JSON.parse(row.organizer)?.name;
   const draft=row&&buildApplicationDraft(JSON.parse(row.posting),validateProfile(JSON.parse(own.data)),{accountId:session.userId,recipient:name,now});
   if(!draft)return reply({error:'Oportunidade indisponível.'},404);
   if(!await canSendApplication(session.userId,env,now))return applicationDraftPage(draft);
   const expires=now+15*60*1000,seal=await reviewSeal(request,row.posting,name,expires);
   return applicationDraftPage(draft,seal?{id,expires,seal}:null);
  }
  if(path==='/api/profiles/application-send'&&(env.APPLICATION_SEND_ENABLED==='true'||env.INTERMEDIATE_APPLICATIONS_ENABLED==='true')){
   if(request.method!=='POST')return reply({error:'Método não permitido.'},405);
   const now=Date.now();
   if(!await allowedDraft(session.userId,env,now)||!await canSendApplication(session.userId,env,now))
    return reply({error:'A candidatura não está disponível nesta conta.'},403);
   const data=await applicationInput(request);
   if(!data||!directId(data.id))return reply({error:'Revê o formulário e confirma o envio.'},400);
   const expires=Number(data.expires);
   if(expires<=now||expires>now+15*60*1000)return reply({error:'A revisão expirou. Abre a candidatura novamente.'},409);
   const row=await applicationDestination(db,data.id,now);
   if(!row)return reply({error:'A oportunidade expirou ou deixou de aceitar respostas.'},409);
   const posting=JSON.parse(row.posting),recipientName=JSON.parse(row.organizer)?.name;
   if(posting.id!==data.id||posting.direct!==true||posting.status!=='verified'||posting.sourceAuthorized!==true||
       posting.public!==true||posting.submitted?.acceptReplies!==true||posting.ownerAccountId===session.userId||
       typeof recipientName!=='string'||!recipientName.trim()||!validId(posting.profileId)||
       !applicationReviewMatches(data.seal,await reviewSeal(request,row.posting,recipientName,expires)))
    return reply({error:'A oportunidade ou o destinatário mudou. Revê a candidatura novamente.'},409);
   const message=await applicationMessage(session.userId,posting,data);
   const headers=new Headers(request.headers);
   headers.set('Content-Type','application/json');headers.delete('Content-Length');
   const receipt=await privateInboxApi(new Request(new URL('/api/inbox/messages',url),{
    method:'POST',headers,body:JSON.stringify(message),
   }),env,{posting:row.posting,organizer:row.organizer,recipient:posting.ownerAccountId,profileId:posting.profileId,opportunityId:posting.id});
   const result=await receipt.json();
   if(!receipt.ok||result.success!==true||result.id!==message.id)
    return reply({error:result.error||'Não foi possível confirmar o envio.'},receipt.ok?503:receipt.status);
   return new Response('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Candidatura enviada</title><h1>Candidatura enviada</h1><p>A mensagem foi entregue na caixa privada do organizador.</p><p><a href="/mensagens/">Ver mensagens</a></p><p><a href="/api/profiles/opportunities/page">Voltar às oportunidades</a></p></html>',{status:receipt.status,headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
   }});
  }
  if(path==='/api/profiles/me'&&request.method==='GET'){
   const row=await db.prepare('SELECT id,data,revision,status,blocked FROM professional_profiles WHERE account_id=?').bind(session.userId).first();
   const plan=await matchingPlan(session.userId,env);
   return reply({success:true,plan,profile:row?{id:row.id,...JSON.parse(row.data),revision:row.revision,status:row.status,blocked:row.blocked===1}:null});
  }
  if(path==='/api/profiles/me'&&request.method==='POST'){
   if(!authorize(session,'profile:edit'))return reply({error:'Forbidden'},403);
   const body=await input(request),data=validateProfile(body?.profile);if(!data||!Number.isSafeInteger(body?.revision)||body.revision<0)return reply({error:'Verifica os campos e as autorizações da ficha.'},400);
   const existing=await db.prepare('SELECT id,revision,data,blocked FROM professional_profiles WHERE account_id=?').bind(session.userId).first();
   if(existing?.blocked===1)return reply({error:'Esta ficha está suspensa. Contacta o apoio para corrigir a situação.'},403);
   if((existing?.revision||0)!==body.revision)return reply({error:'A ficha foi alterada. Atualiza a página antes de voltar a guardar.'},409);
   if(!await reserve(db))return reply({error:'O limite diário de alterações foi atingido. Tenta mais tarde.'},429);
   const id=existing?.id||crypto.randomUUID(),nonce=crypto.randomUUID(),now=Date.now(),revision=body.revision+1;
   const write=existing?db.prepare("UPDATE professional_profiles SET kind=?,data=?,revision=?,submission_id=?,status='pending',updated_at=? WHERE account_id=? AND revision=?").bind(data.kind,JSON.stringify(data),revision,nonce,now,session.userId,body.revision):db.prepare("INSERT INTO professional_profiles(id,account_id,kind,data,revision,submission_id,status,updated_at) SELECT ?,?,?,?,?,?,'pending',? WHERE (SELECT COUNT(*) FROM professional_profiles)<15000").bind(id,session.userId,data.kind,JSON.stringify(data),revision,nonce,now);
   const statements=[write];
   if(data.publishConsent){
    statements.push(db.prepare("INSERT INTO professional_publications(profile_id,account_id,data,revision,approved_at,showcase,matching,country) SELECT id,account_id,data,revision,?,?,?,? FROM professional_profiles WHERE id=? AND submission_id=? AND blocked=0 ON CONFLICT(profile_id) DO UPDATE SET data=excluded.data,revision=excluded.revision,approved_at=excluded.approved_at,showcase=excluded.showcase,matching=excluded.matching,country=excluded.country").bind(now,SECTORS[data.kind].person&&data.showcaseConsent&&data.photoUrl&&data.photoRights?1:0,data.matchingConsent?1:0,countryKey(data.country),id,nonce));
    statements.push(db.prepare("INSERT INTO professional_review_log(id,profile_id,revision,reviewer_id,decision,created_at) SELECT ?,id,revision,'system','auto-publish',? FROM professional_profiles WHERE id=? AND submission_id=? AND blocked=0").bind(crypto.randomUUID(),now,id,nonce));
    statements.push(db.prepare("UPDATE professional_profiles SET status='approved' WHERE id=? AND submission_id=? AND blocked=0").bind(id,nonce));
   }else statements.push(db.prepare('DELETE FROM professional_publications WHERE profile_id=? AND EXISTS(SELECT 1 FROM professional_profiles WHERE id=? AND submission_id=?)').bind(id,id,nonce));
   const out=await db.batch(statements);if(Number(out[0]?.meta?.changes)!==1)return reply({error:'Não foi possível guardar. Atualiza a página ou contacta o apoio.'},409);
   return reply({success:true,id,revision,status:data.publishConsent?'approved':'pending',published:data.publishConsent,message:data.publishConsent?'Ficha validada e publicada automaticamente.':'Ficha guardada em privado. Autoriza a publicação quando estiver pronta.'});
  }

  if(path==='/api/profiles/opportunities/page'&&request.method==='GET'){
   if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true')return reply({error:'Serviço em preparação.'},503);
   const feed=await professionalProfilesApi(new Request(new URL('/api/profiles/opportunities',request.url),{headers:request.headers}),env,ctx);
   if(!feed.ok)return feed;
   const data=await feed.json();
   const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
   const showDraft=await allowedDraft(session.userId,env,Date.now()).catch(()=>false);
   const items=(data.items||[]).map(item=>'<li><strong>'+esc(item.title||'Oportunidade')+'</strong> · '+esc(({offer:'Oferta',request:'Procura',news:'Notícia'})[item.type]||'')+(item.request?'<p>'+esc(item.request.budget)+' · '+esc(item.request.deadlineDate)+'</p><a href="https://www.studiosb6l.com/oportunidades/ver/?id='+encodeURIComponent(item.id)+'">Ver pedido e responder</a>'+(showDraft&&directId(item.id)?' · <a href="/api/profiles/application-draft?id='+encodeURIComponent(item.id)+'">Preparar candidatura</a>':''):'')+'</li>').join('');
   return new Response('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oportunidades | STUDIOSB6L</title><style>body{background:#0a1019;color:#f4f0e8;font:17px/1.6 system-ui;margin:0;padding:24px}main{max-width:720px;margin:auto}a,h1{color:#e1bf78}li{padding:12px;border-bottom:1px solid #75623b}</style><main><a href="/conta/">Voltar à minha conta</a><h1>Oportunidades personalizadas</h1><p>Plano: '+esc(data.paidPlan==='MASTER_PRO'?'Intermédio':data.plan==='master_pro'?'PRO BUSINESS':data.plan==='pro'?'PRO':'Básico')+'</p>'+(items?'<ul>'+items+'</ul>':'<p>Não existem oportunidades verificadas disponíveis para o teu perfil neste momento.</p>')+'</main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
  }
  if(['/api/profiles/opportunities','/api/profiles/intelligence'].includes(path)&&request.method==='GET'){
   if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true')return reply({error:'Serviço em preparação.'},503);
   const own=await db.prepare(publicQuery+' AND p.account_id=? LIMIT 1').bind(session.userId).first();
   const viewer=own&&decoded(own);
   if(!viewer?.matchingConsent)return reply({success:true,items:[]});
   const entitlement=await db.prepare('SELECT plan,provider_reference,verified_at,expires_at,revoked_at FROM professional_entitlements WHERE account_id=?').bind(session.userId).first();
   const now=Date.now();
   if(path==='/api/profiles/intelligence'&&effectiveProfilePlan(entitlement,now)!=='master_pro')return reply({error:'Disponível no PRO BUSINESS.'},403);
   const rows=await db.prepare("SELECT o.data FROM verified_professional_opportunities o WHERE o.expires_at>? AND (o.id NOT LIKE 'direct:%' OR EXISTS(SELECT 1 FROM accounts a JOIN professional_profiles p ON p.account_id=a.id JOIN professional_publications pub ON pub.profile_id=p.id WHERE a.id=json_extract(o.data,'$.ownerAccountId') AND p.id=json_extract(o.data,'$.profileId') AND a.verified=1 AND a.disabled=0 AND p.blocked=0 AND pub.account_id=a.id)) ORDER BY o.expires_at ASC LIMIT 500").bind(now).all();
   const records=(rows.results||[]).flatMap(row=>{try{const r=JSON.parse(row.data);return r.direct===true&&!r.sectors?.includes(viewer.kind)?[]:[r];}catch{return [];}});
   if(path==='/api/profiles/intelligence')return reply({success:true,summary:commercialOpportunitySummary(viewer,records,entitlement,now)});
   const membership=env.INTERMEDIATE_APPLICATIONS_ENABLED==='true'?await loadPaidMembership(session.userId,env,now):null;
   const intermediate=membership?.paymentVerified===true&&membership.plan==='MASTER_PRO';
   const access=intermediate&&effectiveProfilePlan(entitlement,now)==='free'
    ?{plan:'pro_monthly',verified_at:now,expires_at:membership.paidUntil,provider_reference:'verified-current-subscription'}
    :entitlement;
   const selected=selectProfessionalOpportunities(viewer,records,access,now);
   return reply({success:true,plan:effectiveProfilePlan(access,now),...(intermediate?{paidPlan:'MASTER_PRO'}:{}),items:selected.map(item=>{const record=records.find(r=>r.id===item.id);return {...item,title:String(record.title||'').slice(0,200),...(record.direct===true?{request:publicDirectRequest(record)}:{})};})});
  }
  if(path==='/api/profiles/matches'&&request.method==='GET'){
   const own=await db.prepare(publicQuery+' AND p.account_id=? LIMIT 1').bind(session.userId).first();const viewer=own&&decoded(own);
   if(!viewer?.matchingConsent)return reply({success:true,items:[],message:'Publica uma ficha aprovada e autoriza os cruzamentos para receber correspondências.'});
   const plan=await matchingPlan(session.userId,env);
   // All approved sectors participate. Bounded reads, no background robot or automatic messages.
   const rows=plan==='pro'?await db.prepare(publicQuery+' AND p.account_id!=? AND p.matching=1 ORDER BY p.approved_at DESC LIMIT 200').bind(session.userId).all():await db.prepare(publicQuery+' AND p.account_id!=? AND p.matching=1 AND p.country=? ORDER BY p.approved_at DESC LIMIT 200').bind(session.userId,countryKey(viewer.country)).all();
   const candidates=(rows.results||[]).map(decoded).filter(Boolean);return reply({success:true,plan,items:rankProfessionalProfiles(viewer,candidates,{plan})});
  }
  if(path.startsWith('/api/profiles/admin/')){
   if(!authorize(session,'applications:review'))return reply({error:'Moderação reservada ao administrador autenticado com MFA.'},403);
   if(path==='/api/profiles/admin/ingest'&&request.method==='POST'){
    if(env.PROFESSIONAL_OPPORTUNITIES_ENABLED!=='true')return reply({error:'Fontes em preparação.'},503);
    const body=await input(request);if(typeof body?.sourceId!=='string'||!Array.isArray(body.records)||body.records.length>20)return reply({error:'Fonte ou lote inválido (máximo 20).'},400);
    let registry;try{registry=JSON.parse(env.PROFESSIONAL_SOURCE_REGISTRY||'null');}catch{return reply({error:'Fontes autorizadas não configuradas.'},503);}
    if(!registry||!Object.hasOwn(registry,body.sourceId))return reply({error:'Fonte não autorizada.'},403);
    const source={...registry[body.sourceId],id:body.sourceId};
    const records=normalizeAuthorizedFeed(body.records,source);if(!records.length||records.length!==body.records.length)return reply({error:'O lote contém registos inválidos ou duplicados.'},400);
    if(!await reserve(db))return reply({error:'Limite diário atingido.'},429);
    const statements=[db.prepare('DELETE FROM verified_professional_opportunities WHERE id IN (SELECT id FROM verified_professional_opportunities WHERE expires_at<=? LIMIT 100)').bind(Date.now())];
    for(const record of records)statements.push(db.prepare('INSERT INTO verified_professional_opportunities(id,data,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM verified_professional_opportunities)<5000 OR EXISTS(SELECT 1 FROM verified_professional_opportunities WHERE id=?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,expires_at=excluded.expires_at').bind(record.id,JSON.stringify(record),record.expiresAt,record.id));
    statements.push(db.prepare('INSERT INTO professional_review_log VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),'source:'+body.sourceId,1,session.userId,'ingest:'+records.length,Date.now()));
    const results=await db.batch(statements),imported=results.slice(1,-1).reduce((n,r)=>n+Number(r?.meta?.changes||0),0);
    return reply({success:true,imported,capacityReached:imported<records.length});
   }
   if(path==='/api/profiles/admin/list'&&request.method==='GET'){
    const rows=await db.prepare("SELECT id,data,revision,status,blocked,updated_at FROM professional_profiles ORDER BY updated_at DESC LIMIT 50").all();return reply({success:true,profiles:(rows.results||[]).map(r=>({id:r.id,profile:JSON.parse(r.data),revision:r.revision,status:r.status,blocked:r.blocked===1,updatedAt:r.updated_at}))});
   }
   if(path==='/api/profiles/admin/review'&&request.method==='POST'){
    const body=await input(request);if(!validId(body?.id)||!Number.isSafeInteger(body?.revision)||!['unpublish','release'].includes(body?.decision))return reply({error:'Revisão inválida.'},400);
    const row=await db.prepare('SELECT revision FROM professional_profiles WHERE id=?').bind(body.id).first();
    if(!row||row.revision!==body.revision)return reply({error:'A ficha mudou. Atualiza a lista antes de decidir.'},409);
    if(!await reserve(db))return reply({error:'Limite diário atingido.'},429);
    const now=Date.now(),blocked=body.decision==='unpublish'?1:0;
    const results=await db.batch([
     db.prepare('INSERT INTO professional_review_log(id,profile_id,revision,reviewer_id,decision,created_at) SELECT ?,id,revision,?,?,? FROM professional_profiles WHERE id=? AND revision=?').bind(crypto.randomUUID(),session.userId,body.decision,now,body.id,body.revision),
     db.prepare('DELETE FROM professional_publications WHERE profile_id=? AND EXISTS(SELECT 1 FROM professional_profiles WHERE id=? AND revision=?)').bind(body.id,body.id,body.revision),
     db.prepare('UPDATE professional_profiles SET blocked=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(blocked,blocked?'rejected':'pending',now,body.id,body.revision)
    ]);
    if(Number(results.at(-1)?.meta?.changes)!==1)return reply({error:'A ficha mudou. Atualiza a lista.'},409);
    return reply({success:true,published:false,blocked:blocked===1});
   }
  }
  return reply({error:'Not found'},404);
 }catch{return reply({error:'Serviço de perfis temporariamente indisponível.'},503);}
}
