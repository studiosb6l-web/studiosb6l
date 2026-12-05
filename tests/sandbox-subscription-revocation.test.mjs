import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import Stripe from 'stripe';
import {sandboxSubscriptionWebhook} from '../cloudflare/sandbox-subscription-webhook.mjs';
import {persistRecurringEntitlement} from '../cloudflare/recurring-entitlement-reconcile.mjs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';

const origin='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const path='/api/billing/stripe/sandbox-checkout/webhook';
const now=Date.UTC(2026,11,5), end=now+86400000, accountId='b6l-sandbox-fixture-01';
const key='rk_test_mockkey',secret='whsec_mocksecret';
const signer=new Stripe(key);
const subId='sub_testfixture',priceId='price_month',invoiceId='in_current';
const price={id:priceId,active:true,livemode:false,product:'prod_fixture',currency:'eur',type:'recurring',unit_amount:1499,recurring:{interval:'month',interval_count:1}};
const mapping={[priceId]:{plan:'PRO_BUSINESS',interval:'month'}};
const snapshot={accountId,subscriptionId:subId,observedAt:now,paidUntil:end,price,status:'active',invoicePaid:true,admissionVerified:true};
async function scenario(run){
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec('PRAGMA foreign_keys=ON');
  for(const name of ['migrations/001_sessions.sql','migrations/002_accounts.sql','migrations/003_account_onboarding.sql','migrations/006_payhip_admission.sql','paid-subscription-schema.sql']){
   sql.exec(readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8'));
  }
  sql.prepare("INSERT INTO accounts VALUES(?,'fixture@b6l.invalid','artist','NOT_A_LOGIN_PASSWORD',1,0,?)").run(accountId,now);
  sql.prepare('INSERT INTO account_onboarding(account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES(?,?,?,?)').run(accountId,'1'.repeat(64),now,now);
  sql.prepare("INSERT INTO payhip_admission_payments(transaction_id,account_id,paid_at) VALUES('qa',?,?)").run(accountId,now);
  const db={prepare(query){return {bind(...args){const s=sql.prepare(query);return {first:async()=>s.get(...args),run:async()=>({meta:{changes:Number(s.run(...args).changes)}})};}};}};
  const calls=[];
  const sub={object:'subscription',id:subId,livemode:false,status:'active',metadata:{flow:'b6l-subscription-sandbox',account_id:accountId},items:{has_more:false,data:[{price,quantity:1}]},customer:'cus_fixture',latest_invoice:invoiceId};
  const charge={object:'charge',id:'ch_fixture',livemode:false,status:'succeeded',currency:'eur',customer:'cus_fixture',paid:true,captured:true,refunded:true,amount_captured:1499,amount_refunded:1499,payment_intent:'pi_fixture'};
  const invoice={object:'invoice',id:invoiceId,livemode:false,status:'paid',currency:'eur',amount_paid:1499,customer:'cus_fixture',parent:{type:'subscription_details',subscription_details:{subscription:subId}}};
  const payment={object:'invoice_payment',livemode:false,status:'paid',currency:'eur',amount_paid:1499,payment:{type:'payment_intent',payment_intent:'pi_fixture'},invoice:invoiceId};
  const stripe={webhooks:signer.webhooks,
   subscriptions:{retrieve:async(q)=>{calls.push(['subscription',q]);return sub;}},
   charges:{retrieve:async(q)=>{calls.push(['charge',q]);return charge;}},
   invoicePayments:{list:async(q)=>{calls.push(['payment',q]);return {data:[payment],has_more:false};}},
   invoices:{retrieve:async(q)=>{calls.push(['invoice',q]);return invoice;}}
  };
  const env={SUBSCRIPTION_SANDBOX_ACCOUNT_ID:accountId,SUBSCRIPTION_SANDBOX_KEY:key,SUBSCRIPTION_SANDBOX_WEBHOOK_KEY:key,SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET:secret,
   SUBSCRIPTION_SANDBOX_ENABLED:'true',SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED:'true',
   SUBSCRIPTION_SANDBOX_PRODUCT:'prod_fixture',SUBSCRIPTION_SANDBOX_MONTH_PRICE:priceId,SUBSCRIPTION_SANDBOX_YEAR_PRICE:'price_year',
   SUBSCRIPTION_SANDBOX_DB:db,SUBSCRIPTION_SANDBOX_WEBHOOK_RATE_LIMIT:{limit:async()=>({success:true})}};
  const deliver=async(type,body,{created=now/1000,seen=now,secretOverride=secret,livemode=false}={})=>{
   const payload=JSON.stringify({object:'event',id:'evt_fixture',type,created,livemode,data:{object:body}});
   const signature=signer.webhooks.generateTestHeaderString({payload,secret:secretOverride,timestamp:seen/1000});
   const req=new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':signature,'CF-Connecting-IP':'192.0.2.1'},body:payload});
   return (await sandboxSubscriptionWebhook(req,env,{makeStripe:async()=>stripe,now:()=>seen})).status;
  };
  const member=(seen=now)=>loadPaidMembership(accountId,{PAID_SUBSCRIPTIONS_VERIFIED:'true',DB:db},seen);
  const grant=(fields={},seen=now)=>persistRecurringEntitlement(db,{...snapshot,...fields},mapping,seen);
  await run({deliver,grant,member,sub,charge,invoice,payment,calls,sql,stripe});
 }finally{sql.close();}
}
const refund={object:'charge',id:'ch_fixture'}, deleted={object:'subscription',id:subId};

test('a signed, independently verified full refund wins a same-second grant, and repeated delivery is harmless',()=>scenario(async({deliver,grant,member,calls,sql})=>{
 assert.equal(await grant(),true);
 assert.equal((await member()).plan,'PRO_BUSINESS');
 assert.equal(await deliver('charge.refunded',refund),200);
 assert.equal(await member(),null);
 assert.deepEqual(calls[1],['payment',{payment:{type:'payment_intent',payment_intent:'pi_fixture'},limit:2}]);
 assert.equal(await deliver('charge.refunded',refund),200);
 assert.equal(sql.prepare('SELECT revoked_at FROM paid_subscription_entitlements').get().revoked_at,now);
 assert.equal(await grant(),false);
}));

test('refund marker delivered before payment locks out stale grants; expiry remains exact without webhooks',()=>scenario(async({deliver,grant,member,sql})=>{
 assert.equal(await deliver('charge.refunded',refund),200);
 assert.equal(await grant(),false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM paid_subscription_revocations').get().n,1);
 assert.equal(await member(),null);
 assert.equal(await grant({observedAt:now+1000},now+1000),true);
 assert.equal((await member(end-1)).plan,'PRO_BUSINESS');
 assert.equal(await member(end),null);
}));

test('partial, historical and mismatched provider refunds do not revoke access',()=>scenario(async({grant,deliver,member,charge,sub,invoice})=>{
 await grant();
 charge.refunded=false;charge.amount_refunded=100;
 assert.equal(await deliver('charge.refunded',refund),200);
 charge.refunded=true;charge.amount_refunded=1499;sub.latest_invoice='in_newer';
 assert.equal(await deliver('charge.refunded',refund),200);
 sub.latest_invoice=invoiceId;invoice.customer='cus_wrong';
 assert.equal(await deliver('charge.refunded',refund),200);
 assert.equal((await member()).plan,'PRO_BUSINESS');
}));

test('bad signature, live events, wrong fixture and active scheduled cancellation do not revoke',()=>scenario(async({grant,deliver,member,sub,calls})=>{
 await grant();
 assert.equal(await deliver('customer.subscription.deleted',deleted,{secretOverride:'whsec_wrong'}),400);
 assert.equal(await deliver('customer.subscription.deleted',deleted,{livemode:true}),200);
 assert.equal(calls.length,0);
 sub.cancel_at_period_end=true;
 assert.equal(await deliver('customer.subscription.deleted',deleted),200);
 sub.status='canceled';sub.metadata.account_id='other_account';
 assert.equal(await deliver('customer.subscription.deleted',deleted),200);
 assert.equal((await member()).plan,'PRO_BUSINESS');
 sub.metadata.account_id=accountId;
 assert.equal(await deliver('customer.subscription.deleted',deleted),200);
 assert.equal(await member(),null);
}));

test('Stripe retrieval failure returns 503 for retry and never changes paid access',()=>scenario(async({grant,deliver,member,stripe})=>{
 await grant();
 stripe.charges.retrieve=async()=>{throw new Error('test transient network failure');};
 assert.equal(await deliver('charge.refunded',refund),503);
 assert.equal((await member()).plan,'PRO_BUSINESS');
}));

test('committed revocation marker blocks reads even if the second revocation write was interrupted',()=>scenario(async({grant,member,sql})=>{
 await grant();
 sql.prepare('INSERT INTO paid_subscription_revocations VALUES(?,?,?)').run(subId,accountId,now);
 assert.equal(await member(),null);
}));
