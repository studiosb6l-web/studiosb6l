import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import Stripe from 'stripe';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {MANAGED_SUBSCRIPTION_CHECKOUT,MANAGED_SUBSCRIPTION_WEBHOOK,managedSubscriptionApi} from '../cloudflare/managed-subscription-api.mjs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';
import worker from '../cloudflare/artists-api-entry.mjs';
import {createSessionToken, SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';

const timestamp=1796448000;
const account={userId:'fixture-account-A',role:'artist',verified:true,expiresAt:Date.now()+60000};
const b={...account,userId:'fixture-account-B'};
const end=timestamp+31*86400;
const expired=timestamp+46*60;

function fixture({oldLedger=false}={}) {
  const sql=new DatabaseSync(':memory:');
  sql.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
    CREATE TABLE account_onboarding(account_id TEXT,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER); CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL);
    CREATE TABLE payhip_admission_payments(account_id TEXT,revoked_at INTEGER);
    INSERT INTO accounts VALUES('fixture-account-A','artist',1,0),('fixture-account-B','artist',1,0);
    INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES('fixture-account-A',1,2,NULL),('fixture-account-B',1,2,NULL);
    INSERT INTO payhip_admission_payments VALUES('fixture-account-A',NULL),('fixture-account-B',NULL);`);
  for (const name of ['paid-subscription-schema.sql','stripe-subscription-checkout-schema.sql']) {
    const schema=readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8');
    sql.exec(oldLedger&&name==='paid-subscription-schema.sql'
      ? schema.replace("'PRO','MASTER_PRO','PRO_BUSINESS'","'PRO','PRO_BUSINESS'") : schema);
  }
  const DB={
    prepare(query){return {bind(...params){
      const statement=sql.prepare(query);
      return {
        first:async()=>statement.get(...params),
        run:async()=>({meta:{changes:Number(statement.run(...params).changes)}}),
        batchResult:()=>({success:true,results:statement.columns().length
          ? statement.all(...params) : (statement.run(...params),[])})
      };
    }};},
    async batch(statements){
      sql.exec('BEGIN');
      try{const results=statements.map(stmt=>stmt.batchResult());sql.exec('COMMIT');return results;}
      catch(error){sql.exec('ROLLBACK');throw error;}
    }
  };
  const secret='whsec_fixture';
  const env={DB,PAID_SUBSCRIPTIONS_VERIFIED:'true',STRIPE_SUBSCRIPTIONS_LIVE_WEBHOOK_ENABLED:'true',
    STRIPE_SUBSCRIPTIONS_LIVE_CHECKOUT_ENABLED:'true',STRIPE_SUBSCRIPTIONS_LIVE_KEY:'rk_live_Fixture',
    STRIPE_SUBSCRIPTIONS_LIVE_WEBHOOK_SECRET:secret,STRIPE_SUBSCRIPTIONS_LIVE_PRODUCT:'prod_fixture',
    STRIPE_SUBSCRIPTIONS_LIVE_MONTH_PRICE:'price_month',STRIPE_SUBSCRIPTIONS_LIVE_YEAR_PRICE:'price_year',
    STRIPE_SUBSCRIPTION_WEBHOOK_RATE_LIMIT:{limit:async()=>({success:true})}};
  const product={id:'prod_fixture',livemode:true,active:true,tax_code:'txcd_10103001'};
  const prices={
    price_month:[1499,'month',product],price_year:[14990,'year',product],
    price_pro_month:[499,'month',{...product,id:'prod_pro',tax_code:'txcd_10103000'}],
    price_pro_year:[4990,'year',{...product,id:'prod_pro',tax_code:'txcd_10103000'}],
    price_intermediate_month:[999,'month',{...product,id:'prod_intermediate',tax_code:'txcd_10103000'}],
    price_intermediate_year:[9990,'year',{...product,id:'prod_intermediate',tax_code:'txcd_10103000'}],
  };
  function priceFor(id) {
    const [amount,interval,selected]=prices[id];
    return {id,livemode:true,active:true,type:'recurring',currency:'eur',unit_amount:amount,recurring:{interval,interval_count:1},
      tax_behavior:'inclusive',billing_scheme:'per_unit',product:selected};
  }
  const sdk=new Stripe('sk_test_fixture');
  let now=timestamp*1000,session=account,checkout,subscription,invoice,payment,charge,intent,refundInvoice;
  const attempts=new Map();
  const calls={checkout:0,opened:0,terms:[],incidents:[]};
  const stripe={
    webhooks:sdk.webhooks,
    prices:{retrieve:async id=>{if(calls.priceFailure)throw new Error('simulated provider outage');return priceFor(id);}},
    checkout:{sessions:{
      async create(input,{idempotencyKey}) {
        calls.checkout++;
        if(attempts.has(idempotencyKey))return attempts.get(idempotencyKey);
        calls.opened++;
        calls.terms.push(input);
        const price=priceFor(input.line_items[0].price);
        const id='cs_live_fixture'+calls.opened;
        const candidate={id,object:'checkout.session',status:'open',payment_status:'unpaid',livemode:true,mode:'subscription',
          amount_subtotal:price.unit_amount,amount_total:price.unit_amount,currency:'eur',expires_at:input.expires_at,
          metadata:input.metadata,client_reference_id:input.client_reference_id,managed_payments:{enabled:true},
          url:'https://checkout.stripe.com/c/pay/'+id};
        attempts.set(idempotencyKey,candidate);
        checkout=candidate;
        return checkout;
      },
      async retrieve(id){return [...attempts.values()].find(c=>c.id===id);}
    }},
    subscriptions:{retrieve:async id=>{assert.equal(id,subscription.id);return subscription;}},
    invoices:{retrieve:async id=>{
      if(refundInvoice?.id===id)return refundInvoice;
      assert.equal(id,invoice.id);
      return invoice;
    }},
    invoicePayments:{list:async ({invoice:invoiceId,payment:filter})=>{
      if(filter){assert.equal(filter.payment_intent,payment.payment.payment_intent);}
      else assert.equal(invoiceId,payment.invoice);
      return {data:[payment],has_more:false};
    }},
    paymentIntents:{retrieve:async id=>{assert.equal(id,intent.id);return intent;}},
    charges:{retrieve:async id=>{assert.equal(id,charge.id);return charge;}}
  };
  const deps={now:()=>now,checkAuthRate:async()=>null,resolveSession:async()=>session,createStripe:()=>stripe,queueIncident:async(_env,_ctx,code,details)=>calls.incidents.push({code,...details})};
  const checkoutRequest=(interval,patch={})=>managedSubscriptionApi(new Request(ACCOUNT_ORIGIN+MANAGED_SUBSCRIPTION_CHECKOUT,{
    method:'POST',headers:{'Content-Type':'application/json',Origin:ACCOUNT_ORIGIN},body:JSON.stringify({interval}),...patch
  }),env,deps);
  function eventRequest(type,object,{created=Math.floor(now/1000),live=true,signed=true}={}) {
    const payload=JSON.stringify({id:'evt_fixture',object:'event',livemode:live,type,created,data:{object}});
    const signature=signed?sdk.webhooks.generateTestHeaderString({payload,secret,timestamp:Math.floor(now/1000)}):'invalid';
    return managedSubscriptionApi(new Request(ACCOUNT_ORIGIN+MANAGED_SUBSCRIPTION_WEBHOOK,{
      method:'POST',headers:{'Content-Type':'application/json','Stripe-Signature':signature,'CF-Connecting-IP':'203.0.113.1'},body:payload
    }),env,deps);
  }
  function markPaid(until=end) {
    const price=priceFor(checkout.metadata.price_id);
    Object.assign(checkout,{status:'complete',payment_status:'paid',subscription:'sub_fixture',invoice:'in_fixture',customer:'cus_fixture'});
    subscription={id:'sub_fixture',object:'subscription',livemode:true,status:'active',customer:'cus_fixture',latest_invoice:'in_fixture',
      metadata:{...checkout.metadata,account_id:checkout.client_reference_id},
      items:{has_more:false,data:[{id:'si_fixture',price,quantity:1,current_period_start:timestamp,current_period_end:until}]}};
    invoice={id:'in_fixture',object:'invoice',livemode:true,issuer:{type:'stripe'},status:'paid',currency:'eur',
      amount_paid:price.unit_amount,amount_remaining:0,billing_reason:'subscription_create',customer:'cus_fixture',
      parent:{type:'subscription_details',subscription_details:{subscription:subscription.id}}};
    payment={object:'invoice_payment',livemode:true,invoice:invoice.id,status:'paid',currency:'eur',amount_paid:price.unit_amount,
      payment:{type:'payment_intent',payment_intent:'pi_fixture'}};
    intent={id:'pi_fixture',livemode:true,status:'succeeded',currency:'eur',customer:'cus_fixture',amount_received:price.unit_amount,latest_charge:'ch_fixture'};
    charge={id:'ch_fixture',object:'charge',livemode:true,status:'succeeded',currency:'eur',customer:'cus_fixture',payment_intent:'pi_fixture',
      paid:true,captured:true,amount_captured:price.unit_amount,refunded:false,amount_refunded:0,disputed:false};
    return {checkout,subscription,invoice,charge,payment};
  }
  function renew() {
    now+=25*86400*1000;
    const item=subscription.items.data[0];
    item.current_period_start=end;
    item.current_period_end=end+31*86400;
    refundInvoice=invoice;
    invoice={...invoice,id:'in_renewal',billing_reason:'subscription_cycle',lines:{has_more:false,data:[{
      parent:{type:'subscription_item_details',subscription_item_details:{subscription_item:item.id,proration:false}},
      pricing:{price_details:{price:item.price.id}},period:{start:item.current_period_start,end:item.current_period_end}
    }]}};
    subscription.latest_invoice=invoice.id;
    payment.invoice=invoice.id;
    return invoice;
  }
  return {env,checkoutRequest,eventRequest,markPaid,renew,calls,sql,advance:seconds=>{now=seconds*1000;},
    setSession:value=>{session=value;},getCheckout:()=>checkout,load:user=>loadPaidMembership(user,env,now)};
}

test('live switches and account admission protect subscription checkout, even with both prices configured',async()=>{
  const f=fixture();
  try {
    f.env.STRIPE_SUBSCRIPTIONS_LIVE_CHECKOUT_ENABLED='false';
    assert.equal((await f.checkoutRequest('month')).status,503);
    f.env.STRIPE_SUBSCRIPTIONS_LIVE_CHECKOUT_ENABLED='true';
    assert.equal((await f.checkoutRequest('month',{headers:{'Content-Type':'application/json',Origin:'https://other.invalid'}})).status,403);
    assert.equal((await f.checkoutRequest('month',{body:JSON.stringify({interval:'month',amount:1})})).status,400);
    f.setSession(null);
    assert.equal((await f.checkoutRequest('month')).status,401);
    f.setSession(b);
    f.sql.exec("UPDATE account_onboarding SET paid_at=NULL WHERE account_id='fixture-account-B'");
    assert.equal((await f.checkoutRequest('year')).status,403);
    assert.equal(f.calls.opened,0);
  } finally {f.sql.close();}
});

test('both intervals share one reservation and only one live Checkout is ever opened',async()=>{
  const f=fixture();
  try {
    const results=await Promise.all([f.checkoutRequest('month'),f.checkoutRequest('month'),f.checkoutRequest('year')]);
    assert.deepEqual(results.map(r=>r.status),[200,200,409]);
    assert.equal((await results[0].json()).checkoutUrl,(await results[1].json()).checkoutUrl);
    assert.equal(f.calls.opened,1);
    const input=f.calls.terms[0];
    assert.deepEqual(input.managed_payments,{enabled:true});
    assert.equal(Object.hasOwn(input,'automatic_tax'),false);
    assert.equal(input.subscription_data.metadata.account_id,account.userId);
    assert.equal(await f.load(account.userId),null);

    f.advance(expired);
    f.getCheckout().status='expired';
    assert.equal((await f.checkoutRequest('year')).status,200);
    assert.equal(f.calls.opened,2);
  } finally {f.sql.close();}
});

test('an authorised live webhook may confirm the matching account only once',async()=>{
  const f=fixture();
  try {
    assert.equal((await f.checkoutRequest('month')).status,200);
    const {checkout,invoice}=f.markPaid();
    const event=()=>f.eventRequest('checkout.session.completed',checkout);
    assert.equal((await f.eventRequest('checkout.session.completed',checkout,{signed:false})).status,400);
    assert.equal((await f.eventRequest('checkout.session.completed',checkout,{live:false})).status,400);
    invoice.issuer.type='self';
    assert.equal((await event()).status,200);
    assert.equal(await f.load(account.userId),null);
    invoice.issuer.type='stripe';
    assert.equal((await event()).status,200);
    assert.equal((await f.load(account.userId)).paidUntil,end*1000);
    assert.equal(await f.load(b.userId),null);
    assert.equal((await event()).status,200);
    assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM paid_subscription_entitlements').get().n,1);
    assert.equal((await f.checkoutRequest('year')).status,403);
  } finally {f.sql.close();}
});

test('a paid renewal extends one period and a later dispute blocks a replayed payment',async()=>{
  const f=fixture();
  try {
    await f.checkoutRequest('month');
    const {checkout,charge}=f.markPaid();
    await f.eventRequest('checkout.session.completed',checkout);
    const renewal=f.renew();
    assert.equal((await f.eventRequest('invoice.paid',renewal)).status,200);
    assert.equal((await f.load(account.userId)).paidUntil,(end+31*86400)*1000);
    charge.disputed=true;
    const dispute={object:'dispute',charge:charge.id};
    assert.equal((await f.eventRequest('charge.dispute.created',dispute)).status,200);
    assert.equal(await f.load(account.userId),null);
    charge.disputed=false;
    assert.equal((await f.eventRequest('invoice.paid',renewal)).status,200);
    assert.equal(await f.load(account.userId),null);
  } finally {f.sql.close();}
});

test('confirmed cancellation and full refund each revoke the paid membership',async()=>{
  for(const type of ['customer.subscription.deleted','charge.refunded']){
    const f=fixture();
    try{
      await f.checkoutRequest('month');
      const {checkout,subscription,charge}=f.markPaid();
      await f.eventRequest('checkout.session.completed',checkout);
      assert((await f.load(account.userId)).paymentVerified);
      let subject;
      if(type==='customer.subscription.deleted'){
        subscription.status='canceled';
        subscription.ended_at=timestamp;
        subject=subscription;
      }else{
        charge.refunded=true;
        charge.amount_refunded=charge.amount_captured;
        subject=charge;
      }
      assert.equal((await f.eventRequest(type,subject)).status,200);
      assert.equal(await f.load(account.userId),null);
      assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
      assert.equal(await f.load(account.userId),null);
    }finally{f.sql.close();}
  }
});


test('each configured offer selects its own Stripe price and grants the correct plan',async()=>{
  for(const [plan,prefix,product] of [
    ['PRO','PRO_','pro'],['MASTER_PRO','INTERMEDIATE_','intermediate'],
  ]) {
    const f=fixture();
    try {
      const offer='STRIPE_SUBSCRIPTIONS_LIVE_'+prefix;
      Object.assign(f.env,{
        [offer+'PRODUCT']:'prod_'+product,
        [offer+'MONTH_PRICE']:'price_'+product+'_month',
        [offer+'YEAR_PRICE']:'price_'+product+'_year',
      });
      const checkout=()=>f.checkoutRequest('month',{body:JSON.stringify({interval:'month',plan})});
      assert.equal((await checkout()).status,400);
      f.env[offer+'OFFER_ENABLED']='true';
      assert.equal((await checkout()).status,200);
      assert.equal(f.calls.terms[0].line_items[0].price,'price_'+product+'_month');
      assert.equal((await f.checkoutRequest('month')).status,409);
      const paid=f.markPaid();
      // Closed offers still reconcile already-open checkouts and subscriptions.
      f.env[offer+'OFFER_ENABLED']='false';
      assert.equal((await f.eventRequest('checkout.session.completed',paid.checkout)).status,200);
      assert.equal((await f.load(account.userId)).plan,plan);
      assert.equal(await f.load(b.userId),null);
      assert.equal((await f.eventRequest('invoice.paid',f.renew())).status,200);
      assert.equal((await f.load(account.userId)).paidUntil,(end+31*86400)*1000);
      paid.charge.refunded=true;
      paid.charge.amount_refunded=paid.charge.amount_captured;
      assert.equal((await f.eventRequest('charge.refunded',paid.charge)).status,200);
      assert.equal(await f.load(account.userId),null);
    } finally {f.sql.close();}
  }
});

test('Intermédio cannot start checkout on the old ledger; migration enables the annual invoice and grant',async()=>{
  const f=fixture({oldLedger:true});
  try {
    const prefix='STRIPE_SUBSCRIPTIONS_LIVE_INTERMEDIATE_';
    Object.assign(f.env,{
      [prefix+'PRODUCT']:'prod_intermediate',[prefix+'MONTH_PRICE']:'price_intermediate_month',
      [prefix+'YEAR_PRICE']:'price_intermediate_year',[prefix+'OFFER_ENABLED']:'true',
    });
    const checkout=()=>f.checkoutRequest('year',{body:JSON.stringify({interval:'year',plan:'MASTER_PRO'})});
    assert.equal((await checkout()).status,503);
    assert.equal(f.calls.checkout,0);
    const migration=readFileSync(new URL('../cloudflare/migrations/intermedio/0001_expand_paid_subscription_plans.sql',import.meta.url),'utf8');
    f.sql.exec('BEGIN;'+migration+'COMMIT;');
    assert.equal((await checkout()).status,200);
    assert.equal(f.calls.terms[0].line_items[0].price,'price_intermediate_year');
    const annualEnd=timestamp+365*86400;
    const paid=f.markPaid(annualEnd);
    assert.equal(paid.invoice.amount_paid,9990);
    assert.equal((await f.eventRequest('checkout.session.completed',paid.checkout)).status,200);
    const result=await f.load(account.userId);
    assert.equal(result.plan,'MASTER_PRO');
    assert.equal(result.paidUntil,annualEnd*1000);
    assert.equal(await f.load(b.userId),null);
  } finally {f.sql.close();}
});


test('both studios use the normal paid account, share the Business limit and block after revocation',async(t)=>{
  const f=fixture();
  t.after(()=>f.sql.close());
  t.mock.method(Date,'now',()=>timestamp*1000);
  f.sql.exec(`CREATE TABLE ambassador_invites(id TEXT PRIMARY KEY,revoked_at INTEGER,redeemed_by TEXT,redeemed_at INTEGER);
    CREATE TABLE ambassador_grants(account_id TEXT PRIMARY KEY,invite_id TEXT,revoked_at INTEGER);`);
  for(const name of ['migrations/001_sessions.sql','studio-media/allowance.sql','migrations/015_ambassador_studio_exceptions.sql']){
    f.sql.exec(readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8'));
  }
  async function cookieFor(user){
    const {token,hash}=await createSessionToken();
    f.sql.prepare(`INSERT INTO sessions(token_hash,user_id,role,verified,mfa_verified,disabled,expires_at)
      VALUES (?,?,'artist',1,0,0,?)`).run(hash,user.userId,end*1000);
    return SESSION_COOKIE+'='+token;
  }
  const cookieA=await cookieFor(account),cookieB=await cookieFor(b);
  Object.assign(f.env,{
    LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',
    AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
    STUDIO_MEDIA_ASSETS:{fetch:async(request)=>{
      const filename=new URL(request.url).pathname;
      return new Response(readFileSync(new URL('../cloudflare/studio-media/client'+filename,import.meta.url)));
    }},
  });
  const call=(room,{cookie=cookieA,operation,leaf='acesso',origin=ACCOUNT_ORIGIN}={})=>{
    const headers={'CF-Connecting-IP':'203.0.113.1'};
    if(cookie)headers.Cookie=cookie;
    if(operation)Object.assign(headers,{Origin:origin,'X-Studio-Operation':operation});
    return worker.fetch(new Request(ACCOUNT_ORIGIN+'/estudio/'+room+'/'+leaf,{
      method:operation?'POST':'GET',headers,
    }),f.env);
  };
  assert.equal((await call('label',{cookie:'',leaf:''})).status,401);
  assert.equal((await call('raio-x',{leaf:'raiox-pilot.mjs'})).status,403);
  const labelAttempt=crypto.randomUUID();
  assert.equal((await call('label',{operation:labelAttempt})).status,403);

  assert.equal((await f.checkoutRequest('month')).status,200);
  const {checkout,charge}=f.markPaid();
  assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);

  for(const room of ['label','raio-x']){
    assert.equal((await call(room,{cookie:cookieB})).status,403);
    const page=await call(room,{leaf:''});
    assert.equal(page.status,200);
    assert.equal(page.headers.get('Cache-Control'),'private, no-store');
    assert.match(await page.text(),/STUDIOSB6L/);
    assert.equal((await (await call(room)).json()).remaining,10);
  }
  assert.equal((await call('label',{operation:labelAttempt,origin:'https://www.studiosb6l.com'})).status,403);
  assert.equal((await (await call('label',{operation:labelAttempt})).json()).remaining,9);
  assert.equal((await (await call('label',{operation:labelAttempt})).json()).remaining,9);
  assert.equal((await (await call('raio-x',{operation:labelAttempt})).json()).reason,'operation_mismatch');

  const results=await Promise.all(Array.from({length:10},(_,i)=>
    call(i%2?'label':'raio-x',{operation:crypto.randomUUID()})));
  assert.equal(results.filter(r=>r.status===200).length,9);
  assert.equal(results.filter(r=>r.status===409).length,1);
  assert.equal((await (await call('label',{operation:labelAttempt})).json()).remaining,0);
  assert.equal((await (await call('raio-x')).json()).remaining,0);
  const next=Date.UTC(new Date(timestamp*1000).getUTCFullYear(),new Date(timestamp*1000).getUTCMonth()+1,1);
  Date.now.mock.mockImplementation(()=>next);
  assert.equal((await (await call('raio-x')).json()).remaining,10);
  Date.now.mock.mockImplementation(()=>timestamp*1000);
  charge.disputed=true;
  assert.equal((await f.eventRequest('charge.dispute.created',{object:'dispute',charge:charge.id})).status,200);
  for(const room of ['label','raio-x']){
    assert.equal((await call(room)).status,403);
    assert.equal((await call(room,{operation:labelAttempt})).status,403);
  }
  assert.equal(f.sql.prepare('SELECT used FROM rx_export_quota').get().used,10);

  for(const plan of ['PRO','MASTER_PRO']){
    f.sql.prepare('UPDATE paid_subscription_entitlements SET revoked_at=NULL,plan=? WHERE account_id=?')
      .run(plan,account.userId);
    assert.equal((await (await call('label')).json()).reason,'plan_allowance_pending');
  }
  f.sql.exec("UPDATE paid_subscription_entitlements SET plan='PRO_BUSINESS'; UPDATE payhip_admission_payments SET revoked_at=1");
  assert.equal((await call('raio-x')).status,403);
  f.env.RAIO_X_PERSONAL_ENABLED='false';
  assert.equal((await call('raio-x')).status,503);
});

test('waived admission starts a subscription without unlocking it before verified payment',async()=>{
 const f=fixture();
 try{
  f.sql.exec("DELETE FROM payhip_admission_payments WHERE account_id='fixture-account-A'; UPDATE account_onboarding SET paid_at=NULL,activated_at=3 WHERE account_id='fixture-account-A';");
  assert.equal((await f.checkoutRequest('month')).status,403);
  f.sql.exec("INSERT INTO professional_admission_waivers(account_id,granted_at) VALUES('fixture-account-A',3)");
  assert.equal((await f.checkoutRequest('month')).status,200);
  assert.equal(await f.load(account.userId),null);
  const {checkout,invoice}=f.markPaid();
  invoice.issuer.type='self';
  await f.eventRequest('checkout.session.completed',checkout);
  assert.equal(await f.load(account.userId),null);
  invoice.issuer.type='stripe';
  assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
  assert.equal((await f.load(account.userId)).paidUntil,end*1000);
  assert.equal(f.sql.prepare("SELECT paid_at FROM account_onboarding WHERE account_id='fixture-account-A'").get().paid_at,null);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM payhip_admission_payments WHERE account_id='fixture-account-A'").get().n,0);
 }finally{f.sql.close();}
});


test('an eligible Business checkout provider failure alerts without altering the existing response',async()=>{
  const f=fixture();
  try {
    f.env.STRIPE_PRO_BUSINESS_INCIDENT_ALERTS_ENABLED='true';
    f.calls.priceFailure=true;
    f.setSession(null);
    assert.equal((await f.checkoutRequest('month')).status,401);
    f.setSession(account);
    assert.equal((await f.checkoutRequest('month')).status,503);
    assert.deepEqual(f.calls.incidents.map(x=>[x.code,x.invoice]),[['stripe-pro-business-checkout',undefined]]);
  } finally {f.sql.close();}
});

test('the optional incident path reports a verified paid Business invoice when D1 did not grant access',async()=>{
  for (const [mode, enabled, status] of [['IGNORE',false,200],['IGNORE',true,200],['ABORT',true,503]]) {
    const f=fixture();
    try {
      if(enabled)f.env.STRIPE_PRO_BUSINESS_INCIDENT_ALERTS_ENABLED='true';
      assert.equal((await f.checkoutRequest('month')).status,200);
      const {checkout}=f.markPaid();
      const fault=mode==='IGNORE'?"RAISE(IGNORE)":"RAISE(ABORT,'fixture failed write')";
      f.sql.exec('CREATE TRIGGER fixture_fail_access BEFORE INSERT ON paid_subscription_entitlements BEGIN SELECT '+fault+'; END');
      assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,status);
      assert.equal(f.sql.prepare('SELECT COUNT(*) AS total FROM paid_subscription_entitlements').get().total,0);
      assert.deepEqual(f.calls.incidents.map(x=>[x.code,x.invoice]),enabled?[['stripe-pro-business-access','in_fixture']]:[]);
    } finally {f.sql.close();}
  }
});

test('alerts exclude successful access, stale successes revoked on purpose, unsigned events and unpaid checkouts',async()=>{
  const f=fixture();
  try {
    f.env.STRIPE_PRO_BUSINESS_INCIDENT_ALERTS_ENABLED='true';
    assert.equal((await f.checkoutRequest('month')).status,200);
    assert.equal((await f.eventRequest('checkout.session.completed',f.getCheckout())).status,200);
    const {checkout, invoice, subscription}=f.markPaid();
    assert.equal((await f.eventRequest('checkout.session.completed',checkout,{signed:false})).status,400);
    invoice.status='open';
    assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
    invoice.status='paid';
    for(let i=0;i<2;i++)assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
    f.sql.prepare('INSERT INTO paid_subscription_revocations(provider_subscription_id,account_id,observed_at) VALUES(?,?,?)').run(subscription.id,account.userId,timestamp*1000);
    f.sql.prepare('UPDATE paid_subscription_entitlements SET revoked_at=? WHERE account_id=?').run(timestamp*1000,account.userId);
    assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
    assert.deepEqual(f.calls.incidents,[]);
  } finally {f.sql.close();}
});

test('failed readback after a verified paid Business renewal is reported, without changing subscription writes',async()=>{
  const f=fixture();
  try {
    f.env.STRIPE_PRO_BUSINESS_INCIDENT_ALERTS_ENABLED='true';
    assert.equal((await f.checkoutRequest('month')).status,200);
    const {checkout}=f.markPaid();
    assert.equal((await f.eventRequest('checkout.session.completed',checkout)).status,200);
    const renewal=f.renew();
    f.sql.exec('CREATE TRIGGER fixture_fail_renew BEFORE UPDATE OF paid_until ON paid_subscription_entitlements BEGIN SELECT RAISE(IGNORE); END');
    assert.equal((await f.eventRequest('invoice.paid',renewal)).status,200);
    assert.deepEqual(f.calls.incidents.map(x=>[x.code,x.invoice]),[['stripe-pro-business-access','in_renewal']]);
    assert.equal(f.sql.prepare('SELECT paid_until FROM paid_subscription_entitlements WHERE account_id=?').get(account.userId).paid_until,end*1000);
  } finally {f.sql.close();}
});
