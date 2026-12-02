import {reserveArtistTrackOperation} from './artist-track-budget.mjs';
import {validArtistMp3} from './artist-mp3-validation.mjs';
import {resolveArtistTrackAccount} from './artist-track-account.mjs';
import {reserveArtistTrack} from './artist-track-reservation.mjs';
import {trustedAuthOrigin} from './auth-origins.mjs';
// Private single-track upload; never expose bucket keys or enable without reviewed quotas.
export async function artistTrackUpload(request,env){
 const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.ARTIST_AUTHENTICATED_UPLOADS_READY!=='true'||env.ARTIST_UPLOADS_ENABLED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!env.DB||!env.TRACKS)return reply(503,{error:'Uploads unavailable'});
 if(request.method!=='POST'||!trustedAuthOrigin(request.headers.get('Origin')))return reply(403,{error:'Forbidden'});
 try{
 const account=await resolveArtistTrackAccount(request,env);
 if(!account)return reply(403,{error:'Artist account required'});
 const maxBytes=Number(env.ARTIST_TRACK_MAX_BYTES),bytes=Number(request.headers.get('Content-Length'));
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)return reply(503,{error:'Storage budget unavailable'});
 if(!Number.isSafeInteger(bytes)||bytes<4||bytes>20000000||request.headers.get('Content-Type')!=='audio/mpeg'||request.headers.get('X-Music-Rights')!=='confirmed')return reply(400,{error:'Invalid MP3 or missing rights confirmation'});
 if(!await reserveArtistTrackOperation(env.DB))return reply(429,{error:'Daily music operation budget reached'});
 const id=crypto.randomUUID();
 if(!await reserveArtistTrack(env.DB,account,{id,bytes,maxBytes}))return reply(409,{error:'Track, concurrency or storage limit reached'});
 let storageStarted=false;
 try{
 const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
 const chunks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>bytes){await reader.cancel();return reply(413,{error:'Body exceeds declared size'});}chunks.push(value);}
 if(total!==bytes)return reply(400,{error:'Invalid body length'});
 const data=new Uint8Array(total);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 if(!validArtistMp3(data))return reply(400,{error:'Invalid MP3 frames'});
 storageStarted=true;
 // Retain reservation on ambiguous failures until reconciliation confirms deletion.
 await env.TRACKS.put('private/tracks/'+id,data,{httpMetadata:{contentType:'audio/mpeg'},customMetadata:{accountId:account.accountId}});
 const result=await env.DB.prepare("UPDATE artist_track_reservations SET state='stored' WHERE id=? AND account_id=? AND state='pending'").bind(id,account.accountId).run();
 if(Number(result?.meta?.changes)!==1)return reply(503,{error:'Storage reconciliation required'});
 return reply(201,{id,status:'private'});
 }finally{if(!storageStarted)await env.DB.prepare("DELETE FROM artist_track_reservations WHERE id=? AND account_id=? AND state='pending'").bind(id,account.accountId).run();}
 }catch{return reply(503,{error:'Upload unavailable'});}
}
