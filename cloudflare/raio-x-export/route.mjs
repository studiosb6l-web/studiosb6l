import {consumeSQL,planExport} from './quota.mjs';

const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{
 'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'
}});
const MAX_BYTES=80;
async function readFormat(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
 const n=Number(request.headers.get('content-length')??0);
 if(!Number.isFinite(n)||n>MAX_BYTES)return null;
 const reader=request.body.getReader(),bytes=new Uint8Array(MAX_BYTES);
 let pos=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   if(pos+value.length>MAX_BYTES){await reader.cancel();return null;}
   bytes.set(value,pos);pos+=value.length;
  }
  const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,pos)));
  return b&&Object.keys(b).length===1&&(b.format==='mp3'||b.format==='wav')?b.format:null;
 }catch{return null;}finally{reader.releaseLock();}
}

/**
 * Internal module for future route wiring. All dependencies must come from the
 * Worker, not from the request. No production Worker currently imports this.
 * resolveAccount must use the authenticated session, live paid entitlement
 * backed by verified Stripe facts, and a fresh ambassador-grant lookup.
 */
export async function reserveRxExport(request,{enabled,origin,resolveAccount,rateLimit,db,now=Date.now}={}){
 if(enabled!==true||!origin||typeof resolveAccount!=='function'||typeof rateLimit!=='function'||!db)
  return reply(404,{error:'not_available'});
 if(request.method!=='POST')return reply(405,{error:'method_not_allowed'});
 if(request.headers.get('origin')!==origin)return reply(403,{error:'origin_not_allowed'});
 try{
  const verified=await resolveAccount(request);
  if(!verified?.accountId)return reply(401,{error:'sign_in_required'});
  if(!await rateLimit(verified.accountId))return reply(429,{error:'try_later'});
  const format=await readFormat(request);
  if(!format)return reply(400,{error:'invalid_format_request'});
  const decision=planExport({accountId:verified.accountId,ambassadorActive:verified.ambassadorActive,subscription:verified.subscription,now:now(),format});
  if(!decision.ok)return reply(403,{error:decision.reason});
  const result=await db.prepare(consumeSQL).bind(decision.accountId,decision.periodStart,decision.periodEnd).first();
  if(!result)return reply(409,{error:'quota_exhausted',remaining:0,endsAt:decision.periodEnd});
  return reply(200,{remaining:decision.limit-result.used,endsAt:decision.periodEnd,format});
 }catch{return reply(503,{error:'try_later'});}
}
