import {sandboxSubscriptionFixture,sandboxSubscriptionPlan} from './sandbox-subscription-checkout.mjs';
import {firstSandboxSubscriptionProof} from './sandbox-subscription-proof.mjs';
import {persistRecurringEntitlement} from './recurring-entitlement-reconcile.mjs';
import {sandboxRevocationEvents,sandboxRevocationSnapshot} from './sandbox-subscription-revocation.mjs';
import {applySandboxRenewal} from './sandbox-subscription-renewal.mjs';

const sandboxOrigin='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const id=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&value.length>prefix.length?value:null;

// Use the Stripe SDK for the isolated test account and a raw, bounded webhook
// body. Transient Stripe and D1 failures must remain retryable.
export async function applyInitialSandboxWebhook({stripe,env,origin,rawBody,signature,now=Date.now()}){
 const plan=sandboxSubscriptionPlan(env||{});
 let accountId=sandboxSubscriptionFixture(env||{},'month');
 const yearlyAccount=sandboxSubscriptionFixture(env||{},'year');
 const secret=env?.SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET;
 const product=env?.SUBSCRIPTION_SANDBOX_PRODUCT;
 const month=env?.SUBSCRIPTION_SANDBOX_MONTH_PRICE,year=env?.SUBSCRIPTION_SANDBOX_YEAR_PRICE;
 if(origin!==sandboxOrigin||env?.STOP_SERVICE==='true'||env?.PREVIEW_ISOLATED==='true'||env?.SUBSCRIPTION_SANDBOX_ENABLED!=='true'||
    env?.SUBSCRIPTION_SANDBOX_DB_VERIFIED!=='true'||!env.DB||!stripe||
    !/^rk_test_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_KEY||'')||
    !/^[A-Za-z0-9_-]{16,80}$/.test(accountId||'')||!id(secret,'whsec_')||!plan||!yearlyAccount||!(id(product,'prod_')||product===(plan==='MASTER_PRO'?'b6l_intermediate':'b6l_business'))||
    !id(month,'price_')||!id(year,'price_')||month===year)return 'unavailable';
 if(typeof rawBody!=='string'||new TextEncoder().encode(rawBody).length>65536||
    typeof signature!=='string'||signature.length>4096||!Number.isSafeInteger(now))return 'invalid';
 let event;
 try{event=await stripe.webhooks.constructEventAsync(rawBody,signature,secret,300,stripe.constructor?.createSubtleCryptoProvider?.(),now);}
 catch{return 'invalid';}
 if(event?.object!=='event'||event.livemode!==false||event.account||event.context)return 'ignored';
 const managed=env.SUBSCRIPTION_SANDBOX_MANAGED_PAYMENTS_REQUIRED==='true';
 const observedAt=event.created*1000;
 if(!Number.isSafeInteger(event.created)||!Number.isSafeInteger(observedAt)||observedAt<=0||observedAt>now)return 'ignored';
 const priceMap={[month]:{plan,interval:'month'},[year]:{plan,interval:'year'}};
 if(sandboxRevocationEvents.has(event.type)){
   if(env.SUBSCRIPTION_SANDBOX_REVOCATION_ENABLED!=='true')return 'ignored';
   const snapshot=await sandboxRevocationSnapshot(stripe,event,{observedAt,product,priceMap});
   if(!snapshot)return 'ignored';
   return await persistRecurringEntitlement(env.DB,snapshot,priceMap,now)?'applied':'unchanged';
 }
 if(event.type==='invoice.paid'){
   if(env.SUBSCRIPTION_SANDBOX_RENEWAL_ENABLED!=='true')return 'ignored';
   return applySandboxRenewal({stripe,db:env.DB,event,accountId,product,priceMap,observedAt,now,managed});
 }
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return 'ignored';
 const eventCheckout=event.data?.object,sessionId=id(eventCheckout?.id,'cs_test_');
 if(eventCheckout?.object!=='checkout.session'||!sessionId)return 'ignored';

 const checkout=await stripe.checkout.sessions.retrieve(sessionId);
 if(plan==='MASTER_PRO'&&checkout?.client_reference_id===yearlyAccount)accountId=yearlyAccount;
 if(checkout?.id!==sessionId||checkout.livemode!==false||checkout.client_reference_id!==accountId||
    (managed&&checkout.managed_payments?.enabled!==true)||
    checkout.metadata?.flow!=='b6l-subscription-sandbox'||checkout.payment_status!=='paid'||
    !id(checkout.subscription,'sub_')||!id(checkout.invoice,'in_'))return 'ignored';
 const admission=await env.DB.prepare('SELECT 1 AS verified FROM accounts a JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL LIMIT 1').bind(accountId).first();
 if(admission?.verified!==1)return 'ignored';
 const [subscription,invoice,invoicePayments]=await Promise.all([
   stripe.subscriptions.retrieve(checkout.subscription,{expand:['items.data.price.product']}),
   stripe.invoices.retrieve(checkout.invoice),
   stripe.invoicePayments.list({invoice:checkout.invoice,limit:2})
 ]);
 const purchasedPrice=subscription?.items?.data?.[0]?.price;
 const priceProduct=purchasedPrice?.product;
 if(plan==='MASTER_PRO'&&purchasedPrice?.id!==(accountId===yearlyAccount?year:month))return 'ignored';
 if(managed&&invoice?.issuer?.type!=='stripe')return 'ignored';
 if(priceProduct?.id!==product||priceProduct.livemode!==false||priceProduct.active!==true)return 'ignored';
 const paymentId=id(invoicePayments?.data?.[0]?.payment?.payment_intent,'pi_');
 if(!paymentId||invoicePayments.data.length!==1||invoicePayments.has_more!==false)return 'ignored';
 const paymentIntent=await stripe.paymentIntents.retrieve(paymentId);
 const chargeId=id(paymentIntent?.latest_charge,'ch_');
 if(!chargeId)return 'ignored';
 const charge=await stripe.charges.retrieve(chargeId);
 const proof=firstSandboxSubscriptionProof({checkout,subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified:true,priceMap},now);
 if(!proof||paymentIntent.id!==paymentId||charge.id!==chargeId)return 'ignored';
 return await persistRecurringEntitlement(env.DB,{...proof,observedAt},priceMap,now)?'applied':'unchanged';
}

export const SANDBOX_SUBSCRIPTION_WEBHOOK_PATH='/api/billing/stripe/sandbox-checkout/webhook';
const limitBytes=65536;
const response=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra
}});
const unavailable=()=>response(503,{error:'Webhook de teste indisponível.'});

async function readRawBody(body){
 const reader=body.getReader(),buffer=new Uint8Array(limitBytes);
 let length=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if(length+value.length>limitBytes){await reader.cancel();return null;}
   buffer.set(value,length);length+=value.length;
  }
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,length));
 }finally{reader.releaseLock();}
}

async function makeStripe(key){
 const {default:Stripe}=await import('stripe');
 return new Stripe(key,{apiVersion:'2026-11-18.endive',maxNetworkRetries:0,timeout:2500});
}

// Stripe sends an HTTP POST without browser Origin or session. Authentication
// is the Stripe signature; do not extend CORS or create any browser access.
export async function sandboxSubscriptionWebhook(request,env={},deps={}){
 const url=new URL(request.url);
 if(url.origin!==sandboxOrigin||url.pathname!==SANDBOX_SUBSCRIPTION_WEBHOOK_PATH)return response(404,{error:'Not found'});
 if(request.method!=='POST')return response(405,{error:'Method not allowed'},{Allow:'POST'});
 if(url.search||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return response(400,{error:'Pedido inválido.'});
 const signature=request.headers.get('Stripe-Signature');
 if(!signature||signature.length>4096||!request.body)return response(400,{error:'Pedido inválido.'});
 const contentLength=request.headers.get('Content-Length');
 if(contentLength!==null&&(!/^\d+$/.test(contentLength)||Number(contentLength)>limitBytes))return response(413,{error:'Pedido demasiado grande.'});

 const key=env.SUBSCRIPTION_SANDBOX_WEBHOOK_KEY, isolated=env.SUBSCRIPTION_SANDBOX_DB;
 const limiter=env.SUBSCRIPTION_SANDBOX_WEBHOOK_RATE_LIMIT;
 if(env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true'||env.SUBSCRIPTION_SANDBOX_ENABLED!=='true'||
    env.SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED!=='true'||env.SUBSCRIPTION_SANDBOX_DB_VERIFIED!=='true'||
    !/^rk_test_[A-Za-z0-9]+$/.test(key||'')||!id(env.SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET,'whsec_')||
    typeof isolated?.prepare!=='function'||typeof limiter?.limit!=='function'||limiter===env.AUTH_RATE_LIMIT)return unavailable();
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip)return unavailable();
 try{
  if(!(await limiter.limit({key:'sandbox-webhook:'+ip})).success)return response(429,{error:'Limite de pedidos atingido.'});
  let rawBody;
  try{rawBody=await readRawBody(request.body);}catch{return response(400,{error:'Pedido inválido.'});}
  if(rawBody===null)return response(413,{error:'Pedido demasiado grande.'});
  const stripe=await (deps.makeStripe||makeStripe)(key);
  const result=await applyInitialSandboxWebhook({
   stripe,env:{...env,DB:isolated,SUBSCRIPTION_SANDBOX_KEY:key},origin:url.origin,rawBody,signature,now:(deps.now||Date.now)()
  });
  if(result==='unavailable')return unavailable();
  if(result==='invalid')return response(400,{error:'Assinatura inválida.'});
  return response(200,{received:true});
 }catch{return unavailable();}
}
