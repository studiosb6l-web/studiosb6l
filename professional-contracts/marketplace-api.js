import {validateService,validateRequest,validateQuote} from './marketplace-validation.js';
import {canRequestService,canSubmitQuote} from './marketplace-policy.js';
// Adapter requires trusted session resolver and D1 binding. Not mounted in production.
export function createMarketplaceHandler({db,authenticate,enabled=false}){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 return async function handle(request){
 if(!enabled)return json({error:'disabled'},503);
 const url=new URL(request.url);
 if(request.method==='GET'&&url.pathname==='/services'){
 const rows=await db.prepare("SELECT id,title,category,description,country,currency,price_from_cents FROM marketplace_services WHERE status='published' ORDER BY created_at DESC LIMIT 50").all();
 return json({services:rows.results});
 }
 if(request.method!=='POST')return json({error:'not_found'},404);
 if(request.headers.get('Origin')!==url.origin)return json({error:'origin'},403);
 const actor=await authenticate(request);
 if(!actor?.id)return json({error:'unauthorized'},401);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'content_type'},415);
 let body;try{const raw=await request.text();if(raw.length>16000)return json({error:'too_large'},413);body=JSON.parse(raw)}catch{return json({error:'invalid_json'},400)}
 const id=crypto.randomUUID();
 if(url.pathname==='/services'){
 if(actor.verified!==true)return json({error:'forbidden'},403);
 if(!validateService(body))return json({error:'invalid_service'},400);
 await db.prepare("INSERT INTO marketplace_services(id,professional_id,title,category,description,currency,price_from_cents,status) VALUES(?,?,?,?,?,?,?,'draft')").bind(id,actor.id,body.title,body.category,body.description,body.currency,body.price_from_cents).run();
 return json({id,status:'draft'},201);
 }
 if(url.pathname==='/requests'){
 if(!validateRequest(body))return json({error:'invalid_request'},400);
 const service=await db.prepare('SELECT * FROM marketplace_services WHERE id=?').bind(body.service_id).first();
 if(!canRequestService(actor,service))return json({error:'forbidden'},403);
 const result=await db.prepare("INSERT INTO marketplace_requests(id,service_id,client_id,brief) SELECT ?,id,?,? FROM marketplace_services WHERE id=? AND status='published' AND professional_id<>?").bind(id,actor.id,body.brief,body.service_id,actor.id).run();
 return result.meta.changes===1?json({id},201):json({error:'conflict'},409);
 }
 if(url.pathname==='/quotes'){
 if(!validateQuote(body,Date.now()))return json({error:'invalid_quote'},400);
 const r=await db.prepare('SELECT * FROM marketplace_requests WHERE id=?').bind(body.request_id).first();
 if(!r)return json({error:'not_found'},404);
 const s=await db.prepare('SELECT * FROM marketplace_services WHERE id=?').bind(r.service_id).first();
 if(!canSubmitQuote(actor,s,r))return json({error:'forbidden'},403);
 const result=await db.prepare("INSERT INTO marketplace_quotes(id,request_id,professional_id,gross_cents,deliverables,expires_at,status) SELECT ?,r.id,?,?,?,?,'submitted' FROM marketplace_requests r JOIN marketplace_services s ON s.id=r.service_id WHERE r.id=? AND r.status='open' AND s.professional_id=? AND r.client_id<>?").bind(id,actor.id,body.gross_cents,body.deliverables,new Date(body.expires_at).toISOString(),r.id,actor.id,actor.id).run();
 return result.meta.changes===1?json({id},201):json({error:'conflict'},409);
 }
 return json({error:'not_found'},404);
 };
}
