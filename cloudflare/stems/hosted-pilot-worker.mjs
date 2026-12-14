import {hostedTrialLimits as bounds} from './hosted-pilot-contract.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HANDLE=/^[0-9a-f]{32}$/;
const root='https://stems-trial.internal';
const ttl=24*60*60*1000;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const reply=(status,data)=>Response.json(data,{status,headers});
const notFound=()=>reply(404,{error:'not_found'});
const encoder=new TextEncoder();
async function validKey(request,env){
 const secret=env.STEMS_TRIAL_ENGINE_KEY, supplied=request.headers.get('X-B6L-Trial-Key');
 if(typeof secret!=='string'||secret.length<32||secret.length>128||!supplied||supplied.length>128)return false;
 const [a,b]=await Promise.all([secret,supplied].map(s=>crypto.subtle.digest('SHA-256',encoder.encode(s))));
 let diff=0;const aa=new Uint8Array(a),bb=new Uint8Array(b);
 for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];
 return diff===0;
}
async function boundedBody(request){
 const contentLength=request.headers.get('Content-Length');
 if(contentLength!==null&&(!/^\d{1,5}$/.test(contentLength)||Number(contentLength)>bounds.bytes))throw Error('limit_exceeded');
 if(!request.body)throw Error('invalid_wav');
 const reader=request.body.getReader(), data=new Uint8Array(bounds.bytes);let n=0,ended=false;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done){ended=true;break;}
   if(!(value instanceof Uint8Array)||n+value.length>bounds.bytes)throw Error('limit_exceeded');
   data.set(value,n);n+=value.length;
  }
 }finally{if(!ended)void reader.cancel().catch(()=>{});else reader.releaseLock();}
 if(contentLength!==null&&Number(contentLength)!==n)throw Error('invalid_wav');
 return data.subarray(0,n);
}
// Canonical little-endian PCM. Strip all extra metadata by rejecting noncanonical layouts.
function pcmFrames(data){
 if(data.length<46||data.length>bounds.bytes||data.length%2)throw Error('invalid_wav');
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
 if(view.getUint32(0)!==0x52494646||view.getUint32(4,true)!==data.length-8||
    view.getUint32(8)!==0x57415645||view.getUint32(12)!==0x666d7420||view.getUint32(16,true)!==16||
    view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||view.getUint32(24,true)!==16000||
    view.getUint32(28,true)!==32000||view.getUint16(32,true)!==2||view.getUint16(34,true)!==16||
    view.getUint32(36)!==0x64617461||view.getUint32(40,true)!==data.length-44)throw Error('invalid_wav');
 return (data.length-44)/2;
}
export function normalizePilotWav(data){
 const frames=pcmFrames(data),v=new DataView(data.buffer,data.byteOffset,data.byteLength);
 let peak=0;for(let i=44;i<data.length;i+=2){const a=Math.abs(v.getInt16(i,true));if(a>peak)peak=a;}
 // Sample peak normalization, attenuation as needed and up to +6 dB gain. Not true peak,
 // loudness targeting, source separation or a finished production master.
 const ceiling=29203, gain=peak?Math.min(2,ceiling/peak):1, out=new Uint8Array(data.length);
 out.set(data.subarray(0,44));
 const o=new DataView(out.buffer);
 for(let i=44;i<data.length;i+=2)o.setInt16(i,Math.round(v.getInt16(i,true)*gain),true);
 return {preview:out,frames};
}
function responseRecord(handle,inputBytes,frames){
 return reply(200,{preview_handle:handle,input_bytes:inputBytes,duration_seconds:frames/16000,preview_profile:'pcm16-mono-16000'});
}
export async function hostedTrialProcessor(request,env){
 const u=new URL(request.url);
 if(u.origin!==root||u.search||u.hash||env.MESA_QA_PROCESSOR_ENABLED!=='true'||!env.QA_DB)return notFound();
 const account=request.headers.get('X-B6L-Account')??'';
 if(!UUID.test(account)||!await validKey(request,env))return notFound();
 const db=env.QA_DB,now=Date.now();
 try{
  if(u.pathname==='/v1/trial/process'&&request.method==='POST'){
   const operation=request.headers.get('X-B6L-Trial-Operation')??'';
   if(!UUID.test(operation))return notFound();
   if(request.headers.get('Content-Type')!=='audio/wav')return reply(415,{error:'wav_required'});
   let input,result;
   try{input=await boundedBody(request);result=normalizePilotWav(input);}
   catch(e){return reply(e.message==='limit_exceeded'?413:400,{error:e.message==='limit_exceeded'?'limit_exceeded':'unsupported_pilot_wav'});}
   const inputSha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',input)),x=>x.toString(16).padStart(2,'0')).join('');
   const handle=crypto.randomUUID().replaceAll('-','');
   await db.batch([
    db.prepare('DELETE FROM mesa_hosted_trial_previews WHERE handle IN (SELECT handle FROM mesa_hosted_trial_previews WHERE expires_at<=? ORDER BY expires_at LIMIT 8)').bind(now),
    db.prepare('INSERT OR IGNORE INTO mesa_hosted_trial_previews(handle,account_id,operation_id,input_sha256,expires_at,preview) VALUES(?,?,?,?,?,?)').bind(handle,account,operation,inputSha,now+ttl,result.preview.buffer)
   ]);
   const row=await db.prepare('SELECT handle,input_sha256,length(preview) bytes FROM mesa_hosted_trial_previews WHERE account_id=? AND operation_id=? AND expires_at>? LIMIT 1').bind(account,operation,now).first();
   if(!row||row.bytes!==input.length||row.input_sha256!==inputSha||!HANDLE.test(row.handle))return reply(409,{error:'operation_conflict'});
   return responseRecord(row.handle,input.length,result.frames);
  }
  const route=/^\/v1\/trial\/preview\/([0-9a-f]{32})$/.exec(u.pathname);
  if(!route||request.method!=='GET')return notFound();
  const row=await db.prepare('SELECT preview FROM mesa_hosted_trial_previews WHERE handle=? AND account_id=? AND expires_at>? LIMIT 1').bind(route[1],account,now).first();
  if(!row||!(Array.isArray(row.preview)||ArrayBuffer.isView(row.preview)||row.preview instanceof ArrayBuffer))return notFound();
  const bytes=row.preview instanceof ArrayBuffer?new Uint8Array(row.preview):Uint8Array.from(row.preview);
  pcmFrames(bytes);
  return new Response(bytes,{headers:{...headers,'Content-Type':'audio/wav','Content-Disposition':'inline','Content-Length':String(bytes.length)}});
 }catch{return reply(503,{error:'processor_unavailable'});}
}
export default {fetch:hostedTrialProcessor};
