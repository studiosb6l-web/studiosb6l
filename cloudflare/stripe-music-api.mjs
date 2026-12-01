import {musicStripeGateway} from './stripe-music-gateway.mjs';
import {reserveMusicOrder,bindMusicSession,reconcileMusicEvent,musicOrderHistory} from './stripe-music-orders.mjs';
import {resolveSession} from './session-guard.mjs';
import {trustedAuthOrigin,authResponseOrigin} from './auth-origins.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
const reply=(request,status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':authResponseOrigin(request),'Access-Control-Allow-Credentials':'true','Vary':'Origin'}});
async function boundedBody(request,max){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 const chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Body too large');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export async function stripeMusicApi(request,env={},options={}){
 const respond=(status,data)=>reply(request,status,data),path=new URL(request.url).pathname;
 const webhook=path==='/api/billing/stripe/music/webhook';
 if(!['/api/shop/checkout','/api/shop/orders','/api/billing/stripe/music/webhook'].includes(path))return respond(404,{error:'Not found'});
 if(!env.DB||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||env.STRIPE_MUSIC_TEST_ENABLED!=='true'||env.STRIPE_MUSIC_TEST_DB_VERIFIED!=='true')return respond(503,{error:'Test payment integration unavailable'});
 if(!webhook&&request.method==='OPTIONS'){
  if(!trustedAuthOrigin(request.headers.get('Origin')))return respond(403,{error:'Forbidden'});
  return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':authResponseOrigin(request),'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'}});
 }
 if(request.method!==(path==='/api/shop/orders'?'GET':'POST'))return respond(405,{error:'Method not allowed'});
 if(!webhook&&!trustedAuthOrigin(request.headers.get('Origin')))return respond(403,{error:'Forbidden'});
 if(path!=='/api/shop/orders'&&!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return respond(415,{error:'JSON required'});
 let gateway;try{gateway=(options.gatewayFactory||musicStripeGateway)(env);}catch{return respond(503,{error:'Test payment integration unavailable'});}
 if(webhook){
  let body;try{body=await boundedBody(request,65536);}catch{return respond(400,{error:'Invalid webhook body'});}
  let event;try{event=await gateway.verify(body,request.headers.get('Stripe-Signature')||'');}catch{return respond(400,{error:'Invalid signature'});}
  if(event?.livemode!==false||event.account)return respond(400,{error:'Invalid payment environment'});
  try{return respond(200,await reconcileMusicEvent(env.DB,event,false));}catch{return respond(503,{error:'Payment reconciliation pending'});}
 }
 const session=await resolveSession(request,env);
 if(!session||session.role==='owner')return respond(401,{error:'Sign in with a customer account'});
 try{
  const account=await env.DB.prepare('SELECT id FROM accounts WHERE id=? AND verified=1 AND disabled=0').bind(session.userId).first();
  if(!account)return respond(401,{error:'Account unavailable'});
  if(path==='/api/shop/orders')return respond(200,{orders:await musicOrderHistory(env.DB,session.userId,false),testMode:true});
  const limited=await checkAuthRate(request,env);if(limited)return respond(limited,{error:'Checkout temporarily unavailable'});
  let input;try{input=JSON.parse(await boundedBody(request,8192));}catch{return respond(400,{error:'Invalid cart'});}
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['attempt','cart'].includes(k)))return respond(400,{error:'Invalid cart'});
  let order;try{order=await reserveMusicOrder(env.DB,session.userId,input.cart,input.attempt,false);}catch(error){
   if(error.message==='Order retry conflict')return respond(409,{error:'Use the original cart or start a new checkout'});
   if(/Invalid|Unknown|Select|Unexpected|requires|six-track/.test(error.message))return respond(400,{error:'Invalid cart'});
   throw error;
  }
  if(order.paid_at!==null||order.revoked_at!==null)return respond(409,{error:'Order already processed'});
  const checkout=await gateway.checkout(order);
  await bindMusicSession(env.DB,order,checkout);
  if(checkout.status!=='open'||typeof checkout.url!=='string')return respond(409,{error:'Checkout expired or unavailable; start a new checkout'});
  const url=new URL(checkout.url);
  if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com')return respond(409,{error:'Checkout expired or unavailable; start a new checkout'});
  return respond(200,{orderId:order.id,checkoutUrl:url.href,testMode:true,deliveryEnabled:false});
 }catch{return respond(503,{error:'Checkout temporarily unavailable'});}
}
