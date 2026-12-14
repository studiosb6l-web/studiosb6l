// Free Mesa preview: this is independent of paid browser assets and the paid engine.
import {resolveSession} from '../session-guard.mjs';
import {authorize} from '../authorization-policy.mjs';
import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../auth-origins.mjs';
import {checkAuthRate} from '../auth-readiness.mjs';
import {loadPaidMembership} from '../paid-subscription-store.mjs';
import {hostedTrialLimits} from './hosted-pilot-contract.mjs';

export const trialLimits = Object.freeze({bytes:50_000_000,seconds:300});
export const limitsForTrial=env=>env.STEMS_TRIAL_HOSTED_SHORT_PILOT==='true'?hostedTrialLimits:trialLimits;
export const trialPaths = new Set(['/api/stems/trial/status','/api/stems/trial/process','/api/stems/trial/preview']);
const securityHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
const reply=(status,data)=>Response.json(data,{status,headers:securityHeaders});
const fail=(status,reason)=>reply(status,{ok:false,reason});
const handlePattern=/^[A-Za-z0-9_-]{32,64}$/;
export function isTrialProcessorReady(env){
 return env.STEMS_TRIAL_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'&&
  typeof env.STEMS_TRIAL_ENGINE?.fetch==='function'&&typeof env.STEMS_TRIAL_ENGINE_KEY==='string'&&env.STEMS_TRIAL_ENGINE_KEY.length>=32;
}
export function stemsTrialAvailability(request,env,{visitorReady=false}={}){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 const headers={...securityHeaders,Vary:'Origin',...(origin===WEBSITE_ORIGIN?{'Access-Control-Allow-Origin':WEBSITE_ORIGIN}:{})};
 if(url.origin!==ACCOUNT_ORIGIN||url.pathname!=='/api/stems/trial/availability'||url.search||request.headers.has('Authorization'))return Response.json({available:false},{status:404,headers});
 if(origin&&origin!==ACCOUNT_ORIGIN&&origin!==WEBSITE_ORIGIN)return Response.json({available:false},{status:403,headers});
 if(request.method!=='GET')return Response.json({available:false},{status:405,headers});
 return Response.json({available:Boolean(env.STEMS_TRIAL_PUBLIC_ENABLED==='true'&&env.STEMS_TRIAL_HOSTED_SHORT_PILOT!=='true'&&env.LOGIN_ENABLED==='true'&&visitorReady&&env.DB&&isTrialProcessorReady(env)&&typeof env.AUTH_RATE_LIMIT?.limit==='function')},{headers});
}
export function trialPurchase(env){
 const raw=env.TRIAL_TRACK_PRICE_CENTS;
 const amount=typeof raw==='string'&&/^[1-9][0-9]{0,4}$/.test(raw)?Number(raw):499;
 return {amount,currency:'EUR',enabled:false,sandbox:env.STEMS_TRIAL_CHECKOUT_MODE==='sandbox'};
}
const verifiedVisitor="EXISTS(SELECT 1 FROM accounts WHERE id=stems_trial_accounts.account_id AND role='visitor' AND verified=1 AND disabled=0)";
const changed=r=>Number(r?.meta?.changes)===1;
export async function reserveTrial(db,id,now=Date.now()){
 const lease=crypto.randomUUID();
 const q=await db.prepare("UPDATE stems_trial_accounts SET lease=?,lease_until=? WHERE account_id=? AND trial_credits=1 AND (lease IS NULL OR lease_until<=?) AND "+verifiedVisitor)
  .bind(lease,now+15*60*1000,id,now).run();
 return changed(q)?lease:null;
}
export async function releaseTrial(db,id,lease){
 return changed(await db.prepare("UPDATE stems_trial_accounts SET lease=NULL,lease_until=NULL WHERE account_id=? AND lease=? AND trial_credits=1").bind(id,lease).run());
}
export async function finishTrial(db,id,lease,handle,now=Date.now()){
 if(!handlePattern.test(handle))return false;
 return changed(await db.prepare("UPDATE stems_trial_accounts SET trial_credits=0,trial_used_at=?,preview_handle=?,lease=NULL,lease_until=NULL WHERE account_id=? AND lease=? AND lease_until>? AND trial_credits=1 AND "+verifiedVisitor)
  .bind(new Date(now).toISOString(),handle,id,lease,now).run());
}
const getTrial=(db,id)=>db.prepare("SELECT trial_credits,trial_used_at,lease_until,preview_handle FROM stems_trial_accounts WHERE account_id=? AND "+verifiedVisitor).bind(id).first();
// Require canonical RIFF PCM. Noncanonical files must be converted before upload;
// the trusted private decoder must also reject profiles outside this envelope.
export function parseTrialPcmHeader(buffer,{preview=false,bounds=trialLimits}={}){
 if(!(buffer instanceof Uint8Array)||buffer.byteLength<44)throw Error('invalid_wav');
 const dv=new DataView(buffer.buffer,buffer.byteOffset,44);
 const text=(idx,v)=>[...v].every((c,i)=>dv.getUint8(idx+i)===c.charCodeAt(0));
 if(!text(0,'RIFF')||!text(8,'WAVE')||!text(12,'fmt ')||!text(36,'data')||dv.getUint32(16,true)!==16||dv.getUint16(20,true)!==1)throw Error('invalid_wav');
 const channels=dv.getUint16(22,true),rate=dv.getUint32(24,true),bits=dv.getUint16(34,true),block=dv.getUint16(32,true);
 const data=dv.getUint32(40,true),bytes=data+44;
 if(![1,2].includes(channels)||![16,24].includes(bits)||rate<8000||rate>48000||block!==channels*bits/8||
    dv.getUint32(28,true)!==rate*block||!data||data%block!==0||dv.getUint32(4,true)!==bytes-8)throw Error('invalid_wav');
 const seconds=data/(rate*block);
 if(bytes>bounds.bytes||seconds>bounds.seconds)throw Error('limit_exceeded');
 if(bounds.pcm&&(channels!==bounds.pcm.channels||rate!==bounds.pcm.rate||bits!==bounds.pcm.bits))throw Error('invalid_wav');
 if(preview&&(channels!==1||rate!==16000||bits!==16))throw Error('invalid_preview');
 return {channels,rate,bits,bytes,seconds};
}
async function inspectWav(source,preview=false,bounds=trialLimits){
 if(!source)throw Error('invalid_wav');
 const r=source.getReader(),head=new Uint8Array(44),parts=[]; let offset=0,readBytes=0,info;
 try{
  while(offset<head.length){
   const {done,value}=await r.read();
   if(done||!(value instanceof Uint8Array))throw Error('invalid_wav');
   if(!value.length)continue;
   readBytes+=value.length;
   if(readBytes>bounds.bytes)throw Error('limit_exceeded');
   const n=Math.min(value.length,head.length-offset);
   head.set(value.subarray(0,n),offset);offset+=n;parts.push(value);
  }
  info=parseTrialPcmHeader(head,{preview,bounds});
  if(readBytes>info.bytes)throw Error('invalid_wav');
 }catch(e){void r.cancel().catch(()=>{});throw e;}
 let finished=false,error=null;
 const body=new ReadableStream({
  async pull(c){
   if(parts.length){c.enqueue(parts.shift());return;}
   try{
    const {done,value}=await r.read();
    if(done){
     if(readBytes!==info.bytes)throw Error('invalid_wav');
     finished=true;c.close();return;
    }
    if(!(value instanceof Uint8Array))throw Error('invalid_wav');
    readBytes+=value.length;
    if(readBytes>info.bytes)throw Error(readBytes>bounds.bytes?'limit_exceeded':'invalid_wav');
    c.enqueue(value);
   }catch(e){error=e;c.error(e);void r.cancel().catch(()=>{});}
  },
  cancel(){return r.cancel().catch(()=>{});}
 });
 return {info,body,settled:()=>finished,getError:()=>error,dispose:()=>{void r.cancel().catch(()=>{});}};
}
async function smallJson(response){
 if(!response.body||!/^(application\/json)\b/i.test(response.headers.get('Content-Type')??''))throw Error('engine_contract');
 const r=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let length=0, text='';
 try{
  for(;;){
   const {done,value}=await r.read();
   if(done){text+=decoder.decode();return JSON.parse(text);}
   length+=value.byteLength;
   if(length>4096)throw Error('engine_contract');
   text+=decoder.decode(value,{stream:true});
  }
 }finally{void r.cancel().catch(()=>{});}
}
function engineHeaders(env,id,extra={}){
 return {'X-B6L-Trial-Key':env.STEMS_TRIAL_ENGINE_KEY,'X-B6L-Account':id,...extra};
}
export async function stemsTrialApi(request,env){
 const url=new URL(request.url),path=url.pathname,origin=request.headers.get('Origin');
 if(!trialPaths.has(path)||url.origin!==ACCOUNT_ORIGIN||url.search||request.headers.has('Authorization'))return fail(404,'not_available');
 const process=path.endsWith('/process'),preview=path.endsWith('/preview');
 if(request.method!==(process?'POST':'GET'))return fail(405,'method_not_allowed');
 if((origin&&origin!==ACCOUNT_ORIGIN)||(process&&origin!==ACCOUNT_ORIGIN))return fail(403,'origin_not_allowed');
 if(env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!env.DB)return fail(503,'not_available');
 if((process||preview)&&!isTrialProcessorReady(env))return fail(503,'processor_unavailable');
 try{
  const rate=await checkAuthRate(request,env,'stems-trial'); if(rate)return fail(rate,'try_later');
  const session=await resolveSession(request,env);
  if(!authorize(session,'opportunities:read')&&!authorize(session,'profile:read'))return fail(401,'sign_in_required');
  const id=session.userId;
  // Only existing verified billing state is interpreted here; no new roles or billing writes.
  const paid=await loadPaidMembership(id,env);
  const plan=paid?(paid.plan==='PRO_BUSINESS'?'studio':'pro'):'free';
  const trial=session.role==='visitor'&&!paid&&env.STEMS_TRIAL_ENABLED==='true'?await getTrial(env.DB,id):null;
  const enabled=isTrialProcessorReady(env), now=Date.now(), bounds=limitsForTrial(env);
  const reason=paid?'paid_member':session.role!=='visitor'?'visitor_required':!enabled?'processor_unavailable':
   !trial?'not_enrolled':trial.trial_credits===0?'trial_used':trial.lease_until>now?'trial_running':null;
  if(!process&&!preview)return reply(200,{enabled,available:reason===null,preview_available:Boolean(enabled&&trial?.trial_credits===0&&handlePattern.test(trial.preview_handle)),
   trial_credits:trial?.trial_credits??0,trial_used_at:trial?.trial_used_at??null,plan_tier:plan,subscription_status:paid?'active':'inactive',
   limits:bounds,purchase:trialPurchase(env),reason});
  if(!trial)return fail(403,reason||'not_enrolled');
  if(preview){
   if(trial.trial_credits!==0||!handlePattern.test(trial.preview_handle))return fail(404,'preview_unavailable');
   const out=await env.STEMS_TRIAL_ENGINE.fetch(new Request('https://stems-trial.internal/v1/trial/preview/'+trial.preview_handle,
    {headers:engineHeaders(env,id),redirect:'manual'}));
   if(!out.ok||out.headers.get('Content-Type')!=='audio/wav')return fail(404,'preview_unavailable');
   const stream=await inspectWav(out.body,true,bounds);
   return new Response(stream.body,{status:200,headers:{...securityHeaders,'Content-Type':'audio/wav','Content-Disposition':'inline','Content-Length':String(stream.info.bytes)}});
  }
  if(reason)return fail(409,reason);
  if(request.headers.get('Content-Type')!=='audio/wav'||!request.body)return fail(415,'wav_required');
  const length=request.headers.get('Content-Length');
  if(length!==null&&(!/^\d{1,12}$/.test(length)||Number(length)>bounds.bytes))return fail(413,'limit_exceeded');
  let stream;
  try { stream=await inspectWav(request.body,false,bounds); }
  catch(e){return fail(e.message==='limit_exceeded'?413:400,e.message==='limit_exceeded'?'limit_exceeded':'invalid_wav');}
  const lease=await reserveTrial(env.DB,id);
  if(!lease){stream.dispose();return fail(409,'trial_unavailable');}
  try {
   const engine=await env.STEMS_TRIAL_ENGINE.fetch(new Request('https://stems-trial.internal/v1/trial/process',{method:'POST',
    headers:engineHeaders(env,id,{'Content-Type':'audio/wav','X-B6L-Trial-Operation':lease}),
    body:stream.body,duplex:'half',redirect:'manual',signal:AbortSignal.timeout(120_000)}));
   if(!engine.ok||!stream.settled())return fail(422,stream.getError()?.message==='limit_exceeded'?'limit_exceeded':'processing_failed');
   const result=await smallJson(engine);
   if(!handlePattern.test(result?.preview_handle)||result.input_bytes!==stream.info.bytes||
      !Number.isFinite(result.duration_seconds)||Math.abs(result.duration_seconds-stream.info.seconds)>1/stream.info.rate||
      result.preview_profile!=='pcm16-mono-16000')return fail(422,'processing_failed');
   if(await loadPaidMembership(id,env)||!await finishTrial(env.DB,id,lease,result.preview_handle))return fail(409,'trial_unavailable');
   return reply(200,{ok:true,preview_available:true,preview_url:'/api/stems/trial/preview',trial_credits:0});
  }catch{return fail(422,'processing_failed');}
  finally{stream.dispose();await releaseTrial(env.DB,id,lease).catch(()=>{});}
 }catch{return fail(503,'try_later');}
}
