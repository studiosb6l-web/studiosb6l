import {resolveArtistTrackAccount} from './artist-track-account.mjs';
import {reserveArtistTrack} from './artist-track-reservation.mjs';
import {trustedAuthOrigin} from './auth-origins.mjs';
// Private single-track upload; never expose bucket keys or enable without reviewed quotas.
export async function artistTrackUpload(request,env){
 const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.ARTIST_AUTHENTICATED_UPLOADS_READY!=='true'||env.ARTIST_UPLOADS_ENABLED!=='true'||env.STOP_SERVICE==='true'||!env.DB||!env.TRACKS)return reply(503,{error:'Uploads unavailable'});
 if(request.method!=='POST'||!trustedAuthOrigin(request.headers.get('Origin')))return reply(403,{error:'Forbidden'});
 try{
 const account=await resolveArtistTrackAccount(request,env);
 if(!account)return reply(403,{error:'Artist account required'});
 const maxBytes=Number(env.ARTIST_TRACK_MAX_BYTES),bytes=Number(request.headers.get('Content-Length'));
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)return reply(503,{error:'Storage budget unavailable'});
 if(!Number.isSafeInteger(bytes)||bytes<4||bytes>20000000||request.headers.get('Content-Type')!=='audio/mpeg'||request.headers.get('X-Music-Rights')!=='confirmed')return reply(400,{error:'Invalid MP3 or missing rights confirmation'});
 const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
 const chunks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>bytes){await reader.cancel();return reply(413,{error:'Body exceeds declared size'});}chunks.push(value);}
 if(total!==bytes)return reply(400,{error:'Invalid body length'});
 const data=new Uint8Array(total);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 const id3=total>=10&&data[0]===73&&data[1]===68&&data[2]===51&&[2,3,4].includes(data[3])&&data.slice(6,10).every(v=>v<128);
 const frame=data[0]===255&&(data[1]&224)===224&&(data[1]&24)!==8&&(data[1]&6)===2&&(data[2]&240)!==240&&(data[2]&240)!==0&&(data[2]&12)!==12;
 if(!id3&&!frame)return reply(400,{error:'Invalid MP3 signature'});
 const id=crypto.randomUUID();
 if(!await reserveArtistTrack(env.DB,account,{id,bytes,maxBytes}))return reply(409,{error:'Track or storage limit reached'});
 // Retain reservation on ambiguous failures until reconciliation confirms deletion.
 await env.TRACKS.put('private/tracks/'+id,data,{httpMetadata:{contentType:'audio/mpeg'},customMetadata:{accountId:account.accountId}});
 const result=await env.DB.prepare("UPDATE artist_track_reservations SET state='stored' WHERE id=? AND account_id=? AND state='pending'").bind(id,account.accountId).run();
 if(Number(result?.meta?.changes)!==1)return reply(503,{error:'Storage reconciliation required'});
 return reply(201,{id,status:'private'});
 }catch{return reply(503,{error:'Upload unavailable'});}
}
