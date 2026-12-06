import Stripe from 'stripe';
import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {authorize} from './authorization-policy.mjs';
import {canStartSubscription,stripeId} from './managed-subscription-records.mjs';
import {MONTH_OR_YEAR,openManagedSubscriptionCheckout} from './managed-subscription-checkout.mjs';
import {reconcileManagedSubscription} from './managed-subscription-webhook.mjs';
import {resolveSession} from './session-guard.mjs';

export const MANAGED_SUBSCRIPTION_CHECKOUT = '/api/billing/stripe/subscription/checkout';
export const MANAGED_SUBSCRIPTION_WEBHOOK = '/api/billing/stripe/subscription/webhook';

const response=(status,body)=>Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}});

function configuration(env) {
  const key=env.STRIPE_SUBSCRIPTIONS_LIVE_KEY;
  const secret=env.STRIPE_SUBSCRIPTIONS_LIVE_WEBHOOK_SECRET;
  if (!env.DB||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||
      env.STRIPE_SUBSCRIPTIONS_LIVE_WEBHOOK_ENABLED!=='true'||!/^rk_live_[A-Za-z0-9]+$/.test(key||'')||
      !/^whsec_[A-Za-z0-9]+$/.test(secret||'')||
      typeof env.STRIPE_SUBSCRIPTION_WEBHOOK_RATE_LIMIT?.limit!=='function') return null;
  const offers={}, prices={};
  for (const [plan,suffix,taxCode] of [
    ['PRO_BUSINESS','','txcd_10103001'],
    ['PRO','PRO_','txcd_10103000'],
    ['MASTER_PRO','INTERMEDIATE_','txcd_10103000'],
    ['INSTITUTIONAL_PREMIUM','INSTITUTIONAL_',env.STRIPE_SUBSCRIPTIONS_LIVE_INSTITUTIONAL_TAX_CODE],
  ]) {
    const prefix='STRIPE_SUBSCRIPTIONS_LIVE_'+suffix;
    const productId=stripeId(env[prefix+'PRODUCT'],'prod_');
    const month=stripeId(env[prefix+'MONTH_PRICE'],'price_');
    const year=stripeId(env[prefix+'YEAR_PRICE'],'price_');
    if (!productId||!month||!year||month===year||!/^txcd_[0-9]{8}$/.test(taxCode||'')) {
      if (plan==='PRO_BUSINESS') return null;
      continue;
    }
    if (prices[month]||prices[year]) continue;
    if (plan==='PRO_BUSINESS'||(env[prefix+'OFFER_ENABLED']==='true'&&
        (plan!=='INSTITUTIONAL_PREMIUM'||env.INSTITUTIONAL_PREMIUM_SERVICES_VERIFIED==='true')))
      offers[plan]={month,year};
    prices[month]={plan,interval:'month',productId,taxCode};
    prices[year]={plan,interval:'year',productId,taxCode};
  }
  return {key,secret,offers,prices};
}

export function subscriptionOffers(env) {
  if (env.STRIPE_SUBSCRIPTIONS_LIVE_CHECKOUT_ENABLED!=='true'||env.PAID_SUBSCRIPTIONS_VERIFIED!=='true') return {};
  return configuration(env)?.offers??{};
}

// Do not accept a new Intermédio payment while the deployed ledger would reject its plan.
async function subscriptionLedgerPlans(db) {
  try {
    const row=await db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?")
      .bind('paid_subscription_entitlements').first();
    const check=typeof row?.sql==='string'&&row.sql.match(/CHECK\s*\(\s*plan\s+IN\s*\(([^()]+)\)\s*\)/i);
    if (!check) return '';
    return check[1].split(',').map(term=>term.trim()).sort().join(',');
  } catch {
    return '';
  }
}

const intermediatePlans="'MASTER_PRO','PRO','PRO_BUSINESS'";
const institutionalPlans="'INSTITUTIONAL_PREMIUM','MASTER_PRO','PRO','PRO_BUSINESS'";
export async function intermediateLedgerReady(db) {
  return [intermediatePlans,institutionalPlans].includes(await subscriptionLedgerPlans(db));
}
export const isInstitutionalAccount=session=>['company','venue'].includes(session?.role);
export async function institutionalLedgerReady(db) {
  return await subscriptionLedgerPlans(db)===institutionalPlans;
}

async function requestBody(request,limit) {
  const length=request.headers.get('Content-Length');
  if ((length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))||!request.body) throw new Error('Invalid length');
  const reader=request.body.getReader(), data=new Uint8Array(limit);
  let offset=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      if(offset+value.length>limit){await reader.cancel();throw new Error('Too large');}
      data.set(value,offset);
      offset+=value.length;
    }
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data.subarray(0,offset));
  } finally {reader.releaseLock();}
}

function createStripe(key) {
  return new Stripe(key,{apiVersion:'2026-11-18.endive',maxNetworkRetries:0,timeout:3500});
}

export async function managedSubscriptionApi(request,env={},deps={}) {
  const url=new URL(request.url);
  const checkout=url.pathname===MANAGED_SUBSCRIPTION_CHECKOUT;
  if (url.origin!==ACCOUNT_ORIGIN||(!checkout&&url.pathname!==MANAGED_SUBSCRIPTION_WEBHOOK)) return response(404,{success:false});
  if (request.method!=='POST') return response(405,{success:false});
  if (url.search||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')) return response(400,{success:false});
  const config=configuration(env);
  if (!config) return response(503,{success:false});
  const now=(deps.now||Date.now)();
  if (checkout) {
    const offers=subscriptionOffers(env);
    if (!Object.keys(offers).length) return response(503,{success:false});
    if (request.headers.get('Origin')!==ACCOUNT_ORIGIN) return response(403,{success:false});
    let body;
    try{body=JSON.parse(await requestBody(request,1024));}catch{return response(400,{success:false});}
    if (!body||!MONTH_OR_YEAR.has(body.interval)||!Object.keys(body).every(field=>field==='interval'||field==='plan'))
      return response(400,{success:false});
    const plan=Object.hasOwn(body,'plan')?body.plan:'PRO_BUSINESS';
    const priceId=typeof plan==='string'&&Object.hasOwn(offers,plan)?offers[plan][body.interval]:null;
    if (!priceId) return response(400,{success:false});
    try {
      const limited=await (deps.checkAuthRate||checkAuthRate)(request,env);
      if (limited) return response(limited,{success:false});
      const session=await (deps.resolveSession||resolveSession)(request,env);
      if (!authorize(session,'profile:edit')||session.role==='owner') return response(401,{success:false});
      if (plan==='INSTITUTIONAL_PREMIUM') {
        if (!isInstitutionalAccount(session)) return response(403,{success:false});
        if (!await institutionalLedgerReady(env.DB)) return response(503,{success:false});
      }
      if (plan==='MASTER_PRO'&&!await intermediateLedgerReady(env.DB)) return response(503,{success:false});
      if (!await canStartSubscription(env,session.userId)) return response(403,{success:false});
      const stripe=(deps.createStripe||createStripe)(config.key);
      const result=await openManagedSubscriptionCheckout(stripe,env.DB,session.userId,body.interval,priceId,config,now);
      return result.status===200?response(200,{success:true,checkoutUrl:result.checkoutUrl}):response(result.status,{success:false});
    } catch {return response(503,{success:false});}
  }

  const signature=request.headers.get('Stripe-Signature'), ip=request.headers.get('CF-Connecting-IP');
  if (!signature||signature.length>4096) return response(400,{success:false});
  if (!ip) return response(503,{success:false});
  try {
    if (!(await env.STRIPE_SUBSCRIPTION_WEBHOOK_RATE_LIMIT.limit({key:'stripe-subscription:'+ip})).success) return response(429,{success:false});
    let raw;
    try{raw=await requestBody(request,65536);}catch{return response(400,{success:false});}
    const stripe=(deps.createStripe||createStripe)(config.key);
    let event;
    try {
      event=await stripe.webhooks.constructEventAsync(raw,signature,config.secret,300,Stripe.createSubtleCryptoProvider(),now);
    } catch {return response(400,{success:false});}
    if (event?.object!=='event'||event.livemode!==true||event.account||event.context||
        !Number.isSafeInteger(event.created)||!Number.isSafeInteger(event.created*1000)||event.created<=0||event.created*1000>now) return response(400,{success:false});
    await reconcileManagedSubscription(stripe,env.DB,event,config,now);
    return response(200,{received:true});
  } catch {return response(503,{success:false});}
}
