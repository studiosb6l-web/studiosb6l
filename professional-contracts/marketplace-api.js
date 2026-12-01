import {validateService,validateRequest,validateQuote} from './marketplace-validation.js';
import {canRequestService,canSubmitQuote} from './marketplace-policy.js';
// Bound the incoming stream before allocating/parsing the full JSON body.
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)return {error:'invalid_json',status:400};
 const chunks=[];let length=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>16000){await reader.cancel();return {error:'too_large',status:413};}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return {data:JSON.parse(new TextDecoder().decode(bytes))};
 }catch{return {error:'invalid_json',status:400};}
}
// Adapter requires trusted session resolver and D1 binding. Not mounted in production.
export function createMarketplaceHandler({db,authenticate,enabled=false}){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return async function handle(request){
 if(enabled!==true)return json({error:'disabled'},503);
 try{
 const url=new URL(request.url);
 if(request.method==='GET'&&url.pathname==='/services'){
 const rows=await db.prepare("SELECT id,title,category,description,country,currency,price_from_cents FROM marketplace_services WHERE status='published' ORDER BY created_at DESC LIMIT 50").all();
 if(rows?.success===false||!Array.isArray(rows?.results))return json({error:'unavailable'},503);
 return json({services:rows.results});
 }
 if(request.method!=='POST'||!['/services','/requests','/quotes'].includes(url.pathname))return json({error:'not_found'},404);
 if(request.headers.get('Origin')!==url.origin)return json({error:'origin'},403);
 const actor=await authenticate(request);
 if(!actor?.id)return json({error:'unauthorized'},401);
 if(actor.verified!==true)return json({error:'forbidden'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json({error:'content_type'},415);
 const parsed=await readBody(request);if(parsed.error)return json({error:parsed.error},parsed.status);const body=parsed.data;
 const id=crypto.randomUUID();
 if(url.pathname==='/services'){
 if(!validateService(body))return json({error:'invalid_service'},400);
 const saved=await db.prepare("INSERT INTO marketplace_services(id,professional_id,title,category,description,currency,price_from_cents,status) VALUES(?,?,?,?,?,?,?,'draft')").bind(id,actor.id,body.title,body.category,body.description,body.currency,body.price_from_cents).run();
 if(saved?.success===false||saved?.meta?.changes!==1)return json({error:'unavailable'},503);
 return json({id,status:'draft'},201);
 }
 if(url.pathname==='/requests'){
 if(!validateRequest(body))return json({error:'invalid_request'},400);
 const service=await db.prepare('SELECT * FROM marketplace_services WHERE id=?').bind(body.service_id).first();
 if(!canRequestService(actor,service))return json({error:'forbidden'},403);
 const result=await db.prepare("INSERT INTO marketplace_requests(id,service_id,client_id,brief) SELECT ?,id,?,? FROM marketplace_services WHERE id=? AND status='published' AND professional_id<>?").bind(id,actor.id,body.brief,body.service_id,actor.id).run();
 if(result?.success===false)return json({error:'unavailable'},503);
 return result?.meta?.changes===1?json({id},201):json({error:'conflict'},409);
 }
 if(url.pathname==='/quotes'){
 if(!validateQuote(body,Date.now()))return json({error:'invalid_quote'},400);
 const r=await db.prepare('SELECT * FROM marketplace_requests WHERE id=?').bind(body.request_id).first();
 if(!r)return json({error:'not_found'},404);
 const s=await db.prepare('SELECT * FROM marketplace_services WHERE id=?').bind(r.service_id).first();
 if(!canSubmitQuote(actor,s,r))return json({error:'forbidden'},403);
 const result=await db.prepare("INSERT INTO marketplace_quotes(id,request_id,professional_id,gross_cents,deliverables,expires_at,status) SELECT ?,r.id,?,?,?,?,'submitted' FROM marketplace_requests r JOIN marketplace_services s ON s.id=r.service_id WHERE r.id=? AND r.status='open' AND s.professional_id=? AND r.client_id<>?").bind(id,actor.id,body.gross_cents,body.deliverables,new Date(body.expires_at).toISOString(),r.id,actor.id,actor.id).run();
 if(result?.success===false)return json({error:'unavailable'},503);
 return result?.meta?.changes===1?json({id},201):json({error:'conflict'},409);
 }
 return json({error:'not_found'},404);
 }catch{return json({error:'unavailable'},503);}
 };
}
