import test from 'node:test';
import assert from 'node:assert/strict';
import {firstSandboxSubscriptionProof as proof} from '../cloudflare/sandbox-subscription-proof.mjs';
import {recurringEntitlement} from '../cloudflare/recurring-entitlement-policy.mjs';
const now=Date.UTC(2026,11,3);
function fixture(interval){
 const flow='b6l-subscription-sandbox',accountId='synthetic-testing-account', paid=interval==='year'?14990:1499;
 const price={id:'price_approved',currency:'eur',type:'recurring',unit_amount:paid,recurring:{interval,interval_count:1},active:true,livemode:false,billing_scheme:'per_unit'};
 const total=paid+200, paidUntil=now+86400000;
 const checkout={object:'checkout.session',id:'cs_test_fixture',livemode:false,mode:'subscription',status:'complete',payment_status:'paid',currency:'eur',client_reference_id:accountId,metadata:{flow},subscription:'sub_fixture',customer:'cus_fixture',invoice:'in_fixture',amount_subtotal:paid,amount_total:total};
 const subscription={object:'subscription',id:'sub_fixture',livemode:false,status:'active',metadata:{flow,account_id:accountId},items:{has_more:false,data:[{price,quantity:1,current_period_end:paidUntil/1000}]},customer:'cus_fixture',latest_invoice:'in_fixture'};
 const invoice={object:'invoice',id:'in_fixture',livemode:false,billing_reason:'subscription_create',parent:{type:'subscription_details',subscription_details:{subscription:'sub_fixture'}},status:'paid',currency:'eur',customer:'cus_fixture',amount_paid:total,amount_remaining:0};
 const invoicePayments={has_more:false,data:[{object:'invoice_payment',livemode:false,status:'paid',currency:'eur',invoice:'in_fixture',amount_paid:total,payment:{type:'payment_intent',payment_intent:'pi_fixture'}}]};
 const paymentIntent={id:'pi_fixture',livemode:false,status:'succeeded',currency:'eur',customer:'cus_fixture',amount_received:total,latest_charge:'ch_fixture'};
 const charge={id:'ch_fixture',livemode:false,status:'succeeded',currency:'eur',payment_intent:'pi_fixture',paid:true,captured:true,amount_captured:total,refunded:false,amount_refunded:0,disputed:false};
 return {checkout,subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified:true,paidUntil,priceMap:{price_approved:{plan:'PRO_BUSINESS',interval}}};
}
test('initial paid purchase for either approved interval produces a bounded sandbox entitlement',()=>{
 for(const interval of ['month','year']){
  const f=fixture(interval),snapshot=proof(f,now),entitlement=recurringEntitlement(snapshot,f.priceMap,null,now);
  assert.equal(entitlement?.accountId,f.accountId);
  assert.equal(entitlement?.plan,'PRO_BUSINESS');
  assert.equal(entitlement?.paidUntil,f.paidUntil);
 }
});
test('pending, unlinked, expired, wrong-price or real-mode payments do not produce proof',()=>{
 const f=fixture('month'),item=f.subscription.items.data[0];
 for(const invalid of [
  {...f,admissionVerified:false},{...f,accountId:'different'},
  {...f,checkout:{...f.checkout,status:'open',payment_status:'unpaid'}},
  {...f,checkout:{...f.checkout,livemode:true}},
  {...f,checkout:{...f.checkout,payment_status:'no_payment_required'}},
  {...f,subscription:{...f.subscription,customer:'cus_other'}},
  {...f,subscription:{...f.subscription,status:'canceled'}},
  {...f,subscription:{...f.subscription,items:{has_more:false,data:[{...item,current_period_end:now/1000}]}}},
  {...f,subscription:{...f.subscription,items:{has_more:false,data:[{...item,price:{...item.price,unit_amount:1498}}]}}},
  {...f,invoice:{...f.invoice,status:'open'}},{...f,invoice:{...f.invoice,billing_reason:'subscription_cycle'}},
  {...f,invoicePayments:{...f.invoicePayments,has_more:true}},
  {...f,paymentIntent:{...f.paymentIntent,latest_charge:'ch_other'}},
  {...f,charge:{...f.charge,amount_refunded:1}},{...f,charge:{...f.charge,disputed:true}},
  {...f,charge:{...f.charge,refunded:true}},{...f,charge:undefined}
 ])assert.equal(proof(invalid,now),null);
});

import Stripe from 'stripe';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {applyInitialSandboxWebhook,sandboxSubscriptionWebhook,SANDBOX_SUBSCRIPTION_WEBHOOK_PATH} from '../cloudflare/sandbox-subscription-webhook.mjs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';

test('signed sandbox checkout evidence reaches the matching entitlement ledger, without trusting the event body',async()=>{
 const f=fixture('month'),sql=new DatabaseSync(':memory:');
 try{
  sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,verified INTEGER,disabled INTEGER); CREATE TABLE account_onboarding(account_id TEXT,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER); CREATE TABLE payhip_admission_payments(account_id TEXT,revoked_at INTEGER);");
  sql.exec(readFileSync('cloudflare/paid-subscription-schema.sql','utf8'));
  sql.prepare('INSERT INTO accounts VALUES(?,1,0)').run(f.accountId);
  sql.prepare('INSERT INTO account_onboarding VALUES(?,1,2,NULL)').run(f.accountId);
  sql.prepare('INSERT INTO payhip_admission_payments VALUES(?,NULL)').run(f.accountId);
  const DB={prepare(sqlText){return {bind(...args){const stmt=sql.prepare(sqlText);return {
   first:async()=>stmt.get(...args),
   run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})
  };}};}};
  const secret='whsec_integration_fixture',product='b6l_business';
  f.subscription.items.data[0].price.product={id:product,livemode:false,active:true};
  const env={SUBSCRIPTION_SANDBOX_ACCOUNT_ID:f.accountId,SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET:secret,
   SUBSCRIPTION_SANDBOX_PRODUCT:product,SUBSCRIPTION_SANDBOX_MONTH_PRICE:'price_approved',SUBSCRIPTION_SANDBOX_YEAR_PRICE:'price_year',
   SUBSCRIPTION_SANDBOX_KEY:'rk_test_Fixture',SUBSCRIPTION_SANDBOX_ENABLED:'true',SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',DB};
  const sdk=new Stripe('sk_test_fixture');
  let reads=0;
  const stripe={constructor:Stripe,webhooks:sdk.webhooks,
   checkout:{sessions:{retrieve:async key=>{assert.equal(key,f.checkout.id);reads++;return f.checkout;}}},
   subscriptions:{retrieve:async key=>{assert.equal(key,f.subscription.id);return f.subscription;}},
   invoices:{retrieve:async key=>{assert.equal(key,f.invoice.id);return f.invoice;}},
   invoicePayments:{list:async ({invoice})=>{assert.equal(invoice,f.invoice.id);return f.invoicePayments;}},
   paymentIntents:{retrieve:async key=>{assert.equal(key,f.paymentIntent.id);return f.paymentIntent;}},
   charges:{retrieve:async key=>{assert.equal(key,f.charge.id);return f.charge;}}
  };
  const rawBody=JSON.stringify({id:'evt_fixture',object:'event',livemode:false,created:now/1000,type:'checkout.session.completed',
   data:{object:{object:'checkout.session',id:f.checkout.id,payment_status:'paid',client_reference_id:'another-account'}}});
  const signature=sdk.webhooks.generateTestHeaderString({payload:rawBody,secret,timestamp:now/1000});
  const apply=(overrides={})=>applyInitialSandboxWebhook({stripe,env,origin:'https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev',rawBody,signature,now,...overrides});
  const membership=()=>loadPaidMembership(f.accountId,{DB,PAID_SUBSCRIPTIONS_VERIFIED:'true'},now);
  assert.equal(await membership(),null);
  assert.equal(await apply({rawBody:rawBody+' '}),'invalid');
  assert.equal(await apply({env:{...env,SUBSCRIPTION_SANDBOX_DB_VERIFIED:'false'}}),'unavailable');
  assert.equal(await apply({origin:'https://studiosb6l-artists-api.studiosb6l.workers.dev'}),'unavailable');
  assert.equal(reads,0);
  f.checkout.payment_status='unpaid';assert.equal(await apply(),'ignored');
  f.checkout.payment_status='paid';
  f.checkout.client_reference_id='another-account';assert.equal(await apply(),'ignored');
  f.checkout.client_reference_id=f.accountId;
  f.charge.amount_refunded=1;assert.equal(await apply(),'ignored');
  f.charge.amount_refunded=0;
  assert.equal(await membership(),null);
  assert.equal(await apply(),'applied');
  assert.equal((await membership())?.plan,'PRO_BUSINESS');
  assert.equal((await membership())?.paidUntil,f.paidUntil);
  assert.equal(await apply(),'unchanged');
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM paid_subscription_entitlements').get().n,1);

  sql.exec('DELETE FROM paid_subscription_entitlements');
  let limitCalls=0, clientCalls=0;
  const routeEnv={...env,SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED:'true',SUBSCRIPTION_SANDBOX_WEBHOOK_KEY:'rk_test_Webhook',
   DB:{prepare(){throw new Error('Production DB must not be used by the webhook');}},
   SUBSCRIPTION_SANDBOX_DB:DB,
   SUBSCRIPTION_SANDBOX_WEBHOOK_RATE_LIMIT:{limit:async()=>{limitCalls++;return {success:true}}}};
  const request=(origin='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev',options={})=>new Request(origin+SANDBOX_SUBSCRIPTION_WEBHOOK_PATH,{
   method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1','Stripe-Signature':signature},body:rawBody,...options
  });
  const route=(r,e=routeEnv)=>sandboxSubscriptionWebhook(r,e,{now:()=>now,makeStripe:async key=>{
   assert.equal(key,'rk_test_Webhook');clientCalls++;return stripe;
  }});
  assert.equal((await route(request('https://studiosb6l-artists-api.studiosb6l.workers.dev'))).status,404);
  assert.equal((await route(request(undefined,{method:'GET',body:undefined}))).status,405);
  assert.equal((await route(request(),{...routeEnv,SUBSCRIPTION_SANDBOX_DB:undefined})).status,503);
  assert.equal((await route(request(),{...routeEnv,SUBSCRIPTION_SANDBOX_WEBHOOK_KEY:'rk_live_Forbidden'})).status,503);
  assert.equal((await route(request(),{...routeEnv,PREVIEW_ISOLATED:'true'})).status,503);
  assert.equal(limitCalls,0);
  assert.equal((await route(request(undefined,{body:'x'.repeat(65537)}))).status,413);
  assert.equal(clientCalls,0);
  assert.equal((await route(request(undefined,{body:rawBody+' '}))).status,400);
  assert.equal(await membership(),null);
  const completed=await route(request());
  assert.equal(completed.status,200);assert.deepEqual(await completed.json(),{received:true});
  assert.equal((await membership())?.plan,'PRO_BUSINESS');
  assert.equal((await route(request())).status,200);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM paid_subscription_entitlements').get().n,1);
 }finally{sql.close();}
});

test('paid renewal extends the existing subscription once, without reactivating a revoked account',async()=>{
 const {applySandboxRenewal}=await import('../cloudflare/sandbox-subscription-renewal.mjs');
 const f=fixture('month'),item=f.subscription.items.data[0],sql=new DatabaseSync(':memory:');
 try{
  item.id='si_fixture';
  item.current_period_start=now/1000;
  item.price.product={id:'b6l_business',livemode:false,active:true};
  f.invoice.billing_reason='subscription_cycle';
  f.invoice.lines={has_more:false,data:[{
   parent:{type:'subscription_item_details',subscription_item_details:{proration:false,subscription_item:item.id}},
   pricing:{price_details:{price:item.price.id}},period:{start:item.current_period_start,end:item.current_period_end}
  }]};
  sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,verified INTEGER,disabled INTEGER); CREATE TABLE account_onboarding(account_id TEXT,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER); CREATE TABLE payhip_admission_payments(account_id TEXT,revoked_at INTEGER);");
  sql.exec(readFileSync('cloudflare/paid-subscription-schema.sql','utf8'));
  sql.prepare('INSERT INTO accounts VALUES(?,1,0)').run(f.accountId);
  sql.prepare('INSERT INTO account_onboarding VALUES(?,1,2,NULL)').run(f.accountId);
  sql.prepare('INSERT INTO payhip_admission_payments VALUES(?,NULL)').run(f.accountId);
  sql.prepare("INSERT INTO paid_subscription_entitlements VALUES(?,?,'PRO_BUSINESS',?,?,NULL)").run(f.accountId,f.subscription.id,now-2000,now-1);
  const db={prepare(text){return {bind(...args){const stmt=sql.prepare(text);return {
   first:async()=>stmt.get(...args),run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})
  };}};}};
  const stripe={
   invoices:{retrieve:async value=>{assert.equal(value,f.invoice.id);return f.invoice;}},
   subscriptions:{retrieve:async value=>{assert.equal(value,f.subscription.id);return f.subscription;}},
   invoicePayments:{list:async ({invoice})=>{assert.equal(invoice,f.invoice.id);return f.invoicePayments;}},
   paymentIntents:{retrieve:async value=>{assert.equal(value,f.paymentIntent.id);return f.paymentIntent;}},
   charges:{retrieve:async value=>{assert.equal(value,f.charge.id);return f.charge;}}
  };
  const event={data:{object:{object:'invoice',id:f.invoice.id,billing_reason:'subscription_cycle'}}};
  const apply=(opts={})=>applySandboxRenewal({stripe,db,event,now,observedAt:now,accountId:f.accountId,product:'b6l_business',priceMap:f.priceMap,...opts});
  const load=()=>loadPaidMembership(f.accountId,{DB:db,PAID_SUBSCRIPTIONS_VERIFIED:'true'},now);
  assert.equal(await load(),null);
  assert.equal(await apply({accountId:'different'}),'ignored');
  f.invoice.lines.data[0].period.end--;
  assert.equal(await apply(),'ignored');
  f.invoice.lines.data[0].period.end++;
  f.charge.amount_refunded=1;
  assert.equal(await apply(),'ignored');
  f.charge.amount_refunded=0;
  assert.equal(await apply(),'applied');
  assert.equal((await load()).paidUntil,f.paidUntil);
  assert.equal(await apply(),'unchanged');
  sql.prepare('UPDATE paid_subscription_entitlements SET revoked_at=?').run(now);
  assert.equal(await apply(),'ignored');
  assert.equal(await load(),null);
 }finally{sql.close();}
});
