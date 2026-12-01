import {selectInterestNews,readInterestNewsCatalog} from './interest-news-feed.mjs';
import {readInterestLearning} from './interest-learning-store.mjs';
import {interestsPortal} from './interests-portal.mjs';
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {trustedAuthOrigin} from './auth-origins.mjs';
import {readInterestPreferences,writeInterestPreferences} from './interest-preferences-store.mjs';
import {validateInterestPreferences} from './interest-preferences.mjs';
import {recordInterestFeedback} from './interest-learning-store.mjs';
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function input(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>20000){await reader.cancel();return null;}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{return null;}
}
export async function interestsApi(request,env={}){
 if(env.STOP_SERVICE==='true'||env.INTERESTS_ENABLED!=='true'||!env.DB)return reply(503,{error:'Interests are not available yet.'});
 const path=new URL(request.url).pathname;
 if(!['/api/interests/me','/api/interests/feedback','/api/interests/feed','/interests/'].includes(path))return reply(404,{error:'Not found'});
 if(!['GET','POST','DELETE'].includes(request.method))return reply(405,{error:'Method not allowed'});
 const origin=request.headers.get('Origin');
 if((origin&&!trustedAuthOrigin(origin))||(request.method!=='GET'&&!trustedAuthOrigin(origin)))return reply(403,{error:'Forbidden'});
 const limited=await checkAuthRate(request,env);if(limited)return reply(limited,{error:'Please try later.'});
 const session=await resolveSession(request,env);
 if(!authorize(session,'profile:read')&&!authorize(session,'opportunities:read'))return reply(401,{error:'Authentication required.'});
 if(path==='/interests/')return request.method==='GET'?interestsPortal(request,{newsEnabled:env.INTEREST_NEWS_ENABLED==='true'}):reply(405,{error:'Method not allowed'});
 const db=env.DB,id=session.userId;
 try{
  if(path==='/api/interests/feed'){
   if(request.method!=='GET')return reply(405,{error:'Method not allowed'});
   if(env.INTEREST_NEWS_ENABLED!=='true')return reply(503,{error:'News delivery is not enabled.'});
   const preferences=await readInterestPreferences(db,id);
   const preliminary=selectInterestNews(preferences,null);
   if(preliminary.status!=='source_stale_or_invalid')return reply(200,{success:true,...preliminary,delivery:'in_app_on_request',emailDelivery:false,pushDelivery:false});
   const catalog=await readInterestNewsCatalog(),current=await readInterestPreferences(db,id),weights=current.learningConsent?await readInterestLearning(db,id):[];
   return reply(200,{success:true,...selectInterestNews(current,catalog,{weights}),learningEnabled:current.learningConsent,delivery:'in_app_on_request',emailDelivery:false,pushDelivery:false});
  }
  if(path==='/api/interests/me'&&request.method==='GET')return reply(200,{success:true,preferences:await readInterestPreferences(db,id),deliveryStatus:env.INTEREST_NEWS_ENABLED==='true'?'in_app_on_request':'not_connected'});
  if(path==='/api/interests/feedback'&&request.method!=='POST')return reply(405,{error:'Method not allowed'});
  const body=request.method==='POST'?await input(request):null;
  if(request.method==='POST'&&!body)return reply(400,{error:'Invalid preferences.'});
  if(path==='/api/interests/me'&&request.method==='POST'&&!validateInterestPreferences(body))return reply(400,{error:'Invalid preferences.'});
  if(path==='/api/interests/feedback'&&(typeof body.topic!=='string'||body.topic.length>100||!['relevant','irrelevant'].includes(body.feedback)))return reply(400,{error:'Invalid feedback.'});
  const day=new Date().toISOString().slice(0,10);
  const reserved=await db.prepare('INSERT INTO interest_write_budget(day,used) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<100').bind(day).run();
  if(Number(reserved?.meta?.changes)!==1)return reply(429,{error:'Daily write limit reached.'});
  if(request.method==='DELETE'){
   if(path!=='/api/interests/me')return reply(405,{error:'Method not allowed'});
   await db.batch([db.prepare('DELETE FROM account_interest_learning WHERE account_id=?').bind(id),db.prepare('DELETE FROM account_interest_preferences WHERE account_id=?').bind(id)]);
   return reply(200,{success:true});
  }
  if(path==='/api/interests/feedback')return await recordInterestFeedback(db,id,body.topic,body.feedback)?reply(200,{success:true}):reply(409,{error:'Learning consent and an existing interest are required.'});
  return reply(200,{success:true,preferences:await writeInterestPreferences(db,id,body),deliveryStatus:env.INTEREST_NEWS_ENABLED==='true'?'in_app_on_request':'not_connected'});
 }catch{return reply(503,{error:'Interests are temporarily unavailable.'});}
}
