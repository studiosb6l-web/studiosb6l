import test from 'node:test';
import assert from 'node:assert/strict';
import {beginTrialTrackCheckout, trialCheckoutConfigured, trialTrackPaymentReceipt, trialTrackPrice} from '../cloudflare/stems/trial-purchase.mjs';
const sandbox = {TRIAL_CHECKOUT_SANDBOX:'true',DEPLOYMENT_ENV:'sandbox',TRIAL_STRIPE_RESTRICTED_KEY:'rk_test_fixture',TRIAL_STRIPE_PRICE_ID:'price_fixture',TRIAL_TRACK_PRICE_CENTS:'999'};
const owner = {accountId:'alice', job:{id:'sample1',accountId:'alice',state:'ready'}};
test('quote has no default, and only the candidate sandbox values are accepted',()=>{
  assert.equal(trialTrackPrice(),null);
  assert.deepEqual(trialTrackPrice({TRIAL_TRACK_PRICE_CENTS:'1499'}),{cents:1499,currency:'eur'});
  assert.equal(trialTrackPrice({TRIAL_TRACK_PRICE_CENTS:'4.99'}),null);
  assert.equal(trialCheckoutConfigured({...sandbox,DEPLOYMENT_ENV:'production'}),false);
  assert.equal(trialCheckoutConfigured({...sandbox,TRIAL_STRIPE_RESTRICTED_KEY:'rk_live_fixture'}),false);
});
test('checkout rejects other accounts, incomplete jobs and mismatched or live prices',async()=>{
  let reads=0;
  const stripe={prices:{retrieve:async()=>{reads++;return {id:'price_fixture',active:true,livemode:true,type:'one_time',currency:'eur',unit_amount:999,billing_scheme:'per_unit'};}}};
  assert.equal(await beginTrialTrackCheckout({},stripe,owner),null);
  assert.equal(await beginTrialTrackCheckout(sandbox,stripe,{...owner,accountId:'bob'}),null);
  assert.equal(await beginTrialTrackCheckout(sandbox,stripe,{...owner,job:{...owner.job,state:'processing'}}),null);
  assert.equal(reads,0);
  assert.equal(await beginTrialTrackCheckout(sandbox,stripe,owner),null);
  assert.equal(reads,1);
});
test('test checkout binds one verified stripe Price to one owned ready job',async()=>{
  const stripe={prices:{retrieve:async()=>({id:'price_fixture',active:true,livemode:false,type:'one_time',currency:'eur',unit_amount:999,billing_scheme:'per_unit'})},checkout:{sessions:{create:async(a,b)=>{
    assert.deepEqual(a.line_items,[{price:'price_fixture',quantity:1}]);
    assert.equal(a.metadata.b6l_account,'alice'); assert.equal(a.metadata.b6l_job,'sample1');
    assert.equal(a.mode,'payment'); assert.match(b.idempotencyKey,/alice-sample1-999$/);
    return {id:'cs_test_a',livemode:false,url:'https://checkout.stripe.com/c/pay/cs_test_a'};
  }}}};
  assert.deepEqual(await beginTrialTrackCheckout(sandbox,stripe,owner),{id:'cs_test_a',url:'https://checkout.stripe.com/c/pay/cs_test_a',cents:999,currency:'eur'});
});
test('only signed-handler-quality paid and correlated receipts yield an idempotent grant key',()=>{
  const s={object:'checkout.session',id:'cs_test_a',livemode:false,mode:'payment',payment_status:'paid',amount_total:999,currency:'eur',client_reference_id:'sample1',metadata:{b6l_action:'mesa_trial_export',b6l_job:'sample1',b6l_account:'alice'}};
  const order={sessionId:'cs_test_a',jobId:'sample1',accountId:'alice',cents:999};
  const event=(type,patch={})=>({type,livemode:false,data:{object:{...s,...patch}}});
  for(const type of ['checkout.session.completed','checkout.session.async_payment_succeeded'])
    assert.deepEqual(trialTrackPaymentReceipt(event(type),order),{grantKey:'cs_test_a',jobId:'sample1',accountId:'alice'});
  assert.equal(trialTrackPaymentReceipt(event('checkout.session.completed',{payment_status:'unpaid'}),order),null);
  assert.equal(trialTrackPaymentReceipt(event('checkout.session.completed',{amount_total:9990}),order),null);
  assert.equal(trialTrackPaymentReceipt(event('checkout.session.completed',{metadata:{...s.metadata,b6l_account:'bob'}}),order),null);
  assert.equal(trialTrackPaymentReceipt(event('checkout.session.async_payment_failed'),order),null);
});
