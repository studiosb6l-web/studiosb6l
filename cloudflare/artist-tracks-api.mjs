import {reserveArtistTrackOperation} from './artist-track-budget.mjs';
import {resolveArtistTrackAccount} from './artist-track-account.mjs';
import {trustedAuthOrigin} from './auth-origins.mjs';
const headers={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
// Every query binds the current account; IDs never grant access to another artist's files.
export async function artistTracksApi(request,env){
 if(env.ARTIST_AUTHENTICATED_UPLOADS_READY!=='true'||env.ARTIST_UPLOADS_ENABLED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!env.DB||!env.TRACKS)return reply(503,{error:'Music library unavailable'});
 const origin=request.headers.get('Origin');
 if((origin&&!trustedAuthOrigin(origin))||(request.method==='DELETE'&&!trustedAuthOrigin(origin)))return reply(403,{error:'Forbidden'});
 if(!['GET','DELETE'].includes(request.method))return reply(405,{error:'Method not allowed'});
 try{
  const account=await resolveArtistTrackAccount(request,env);
  if(!account)return reply(403,{error:'Artist account required'});
  const path=new URL(request.url).pathname;
  if(path==='/api/profiles/tracks'&&request.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,bytes,state,created_at FROM artist_track_reservations WHERE account_id=? ORDER BY created_at DESC LIMIT 49').bind(account.accountId).all();
   return reply(200,{success:true,limit:account.limit,tracks:rows.results||[]});
  }
  const match=path.match(/^\/api\/profiles\/tracks\/([a-f0-9-]{36})$/);
  if(!match)return reply(404,{error:'Not found'});
  const id=match[1];
  const row=await env.DB.prepare('SELECT id,bytes,state FROM artist_track_reservations WHERE id=? AND account_id=?').bind(id,account.accountId).first();
  if(!row)return reply(404,{error:'Not found'});
  if(request.method==='DELETE'){
   // Pending uploads may still write R2. Never release their reservation here.
   if(!['stored','deleting'].includes(row.state))return reply(409,{error:'Upload reconciliation required'});
   if(!await reserveArtistTrackOperation(env.DB))return reply(429,{error:'Daily music operation budget reached'});
   await env.DB.prepare("UPDATE artist_track_reservations SET state='deleting' WHERE id=? AND account_id=? AND state='stored'").bind(id,account.accountId).run();
   await env.TRACKS.delete('private/tracks/'+id);
   await env.DB.prepare("DELETE FROM artist_track_reservations WHERE id=? AND account_id=? AND state='deleting'").bind(id,account.accountId).run();
   return reply(200,{success:true});
  }
  if(row.state!=='stored')return reply(409,{error:'Track unavailable'});
  const object=await env.TRACKS.get('private/tracks/'+id);
  if(!object)return reply(404,{error:'Track unavailable'});
  return new Response(object.body,{headers:{...headers,'Content-Type':'audio/mpeg','Content-Disposition':'inline; filename="'+id+'.mp3"','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
 }catch{return reply(503,{error:'Music library unavailable'});}
}
