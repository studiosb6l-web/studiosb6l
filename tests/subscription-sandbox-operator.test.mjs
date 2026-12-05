import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {makeSandboxCheckout} from '../scripts/test-subscription-sandbox.mjs';
import {resolveSession} from '../cloudflare/session-guard.mjs';
import {sandboxSubscriptionCheckout} from '../cloudflare/sandbox-subscription-checkout.mjs';

const worker='studiosb6l-artists-api-sandbox';
const base='https://'+worker+'.studiosb6l.workers.dev';
const dbId='54a94461-1d2e-4af5-91d0-4702b05aab69';
const fakeToken='fixture-cloudflare-token';
async function fakeSystem(run){
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec('PRAGMA foreign_keys=ON');
  for(const name of ['migrations/001_sessions.sql','migrations/002_accounts.sql','migrations/003_account_onboarding.sql','migrations/006_payhip_admission.sql','paid-subscription-schema.sql','subscription-sandbox-fixture.sql']){
   sql.exec(readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8'));
  }
  const DB={prepare(sqlText){return {bind(...args){const s=sql.prepare(sqlText);return {first:async()=>s.get(...args)}}}}};
  const names=['SUBSCRIPTION_SANDBOX_KEY','SUBSCRIPTION_SANDBOX_WEBHOOK_KEY','SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET'];
  const settings={bindings:[
   {name:'DB',type:'d1',id:dbId},{name:'SUBSCRIPTION_SANDBOX_DB',type:'d1',id:dbId},
   {name:'AUTH_RATE_LIMIT',type:'ratelimit',namespace_id:'2026120401'},
   {name:'SUBSCRIPTION_SANDBOX_WEBHOOK_RATE_LIMIT',type:'ratelimit',namespace_id:'2026120402'},
   ...names.map(name=>({name,type:'secret_text'})),
   ...Object.entries({STOP_SERVICE:'false',LOGIN_ENABLED:'false',REGISTRATION_ENABLED:'false',SUBSCRIPTION_SANDBOX_ENABLED:'true',
    SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED:'true',SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',SUBSCRIPTION_SANDBOX_ACCOUNT_ID:'b6l-sandbox-fixture-01'
   }).map(([name,value])=>({name,text:value,type:'plain_text'}))
  ]};
  const state={writes:0,opened:0,posted:0,enable:true,livemode:false,checkoutStatus:200,bodyMode:null};
  const workerEnv={DB,STOP_SERVICE:'false',SUBSCRIPTION_SANDBOX_ENABLED:'true',SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',
   SUBSCRIPTION_SANDBOX_KEY:'rk_test_Fixture',SUBSCRIPTION_SANDBOX_ACCOUNT_ID:'b6l-sandbox-fixture-01',
   SUBSCRIPTION_SANDBOX_MONTH_PRICE:'price_month',SUBSCRIPTION_SANDBOX_YEAR_PRICE:'price_year',SUBSCRIPTION_SANDBOX_PRODUCT:'prod_fixture'};
  const ok=result=>Response.json({success:true,result});
  async function fetchFn(input,options){
   const url=new URL(input),headers=new Headers(options.headers);
   assert.equal(options.redirect,'error');
   if(url.origin==='https://api.cloudflare.com'){
    assert.equal(headers.get('Authorization'),'Bearer '+fakeToken);
    if(url.pathname.endsWith('/workers/scripts/'+worker+'/settings'))return ok(settings);
    if(url.pathname.endsWith('/d1/database/'+dbId))return ok({uuid:dbId,name:'studiosb6l-artists-sandbox-db'});
    assert.ok(url.pathname.endsWith('/d1/database/'+dbId+'/query'));
    const {sql:query,params}=JSON.parse(options.body),statement=sql.prepare(query);
    if(query.startsWith('SELECT'))return ok([{success:true,results:statement.all(...params)}]);
    state.writes++;
    const result=statement.run(...params);return ok([{success:true,meta:{changes:Number(result.changes)}}]);
   }
   assert.equal(url.origin,base);
   if(url.pathname==='/health'){
    assert.equal(headers.has('Authorization'),false);
    return Response.json({service:worker,mode:'sandbox',checkoutEnabled:state.enable,databaseBindings:true});
   }
   state.posted++;
   const bearer=headers.get('Authorization');
   assert.match(bearer,/^Bearer [A-Za-z0-9_-]{43}$/);
   const existing=sql.prepare('SELECT * FROM sessions').get();
   assert.match(existing.token_hash,/^[0-9a-f]{64}$/);
   assert.notEqual(existing.token_hash,bearer.slice(7));
   assert.equal(existing.mfa_verified,0);
   assert.equal(existing.role,'artist');
   if(state.checkoutStatus!==200)return new Response('untrusted response text',{status:state.checkoutStatus});
   const interval=url.pathname.endsWith('/year')?'year':'month';
   const subtotalCents=interval==='year'?14990:1499;
   let body;
   if(state.bodyMode==='gateway-empty')body=new ReadableStream({start(stream){stream.close();}});
   if(state.bodyMode==='unexpected')body='x';
   return sandboxSubscriptionCheckout(new Request(input,{method:options.method,headers,...(body===undefined?{}:{body,duplex:'half'})}),workerEnv,{
    resolveSession,checkAuthRate:async()=>null,
    makeStripe:async()=>({
     prices:{retrieve:async id=>({id,currency:'eur',type:'recurring',unit_amount:subtotalCents,active:true,livemode:false,
      billing_scheme:'per_unit',recurring:{interval,interval_count:1},product:'prod_fixture'})},
     products:{retrieve:async id=>({id,active:true,livemode:false})},
     checkout:{sessions:{create:async options=>{
      state.opened++;
      assert.equal(options.client_reference_id,'b6l-sandbox-fixture-01');
      assert.equal(options.subscription_data.metadata.account_id,'b6l-sandbox-fixture-01');
      return {url:(state.checkoutUrl??'https://checkout.stripe.com/c/pay/cs_'+(state.livemode?'live':'test')+'_fixture#fragment'),livemode:state.livemode,mode:'subscription',
       status:'open',payment_status:'unpaid',currency:'eur',amount_subtotal:subtotalCents};
     }}}
    })
   });
  }
  await run({sql,settings,state,checkout:interval=>makeSandboxCheckout({interval,apiToken:fakeToken,fetchFn}),sessionCount:()=>sql.prepare('SELECT COUNT(*) AS n FROM sessions').get().n});
 }finally{sql.close();}
}
test('both approved intervals use a real hashed synthetic session and preserve zero entitlements',()=>fakeSystem(async({sql,state,checkout,sessionCount})=>{
 for(const [interval,cents] of [['month',1499],['year',14990]]){
  assert.deepEqual(await checkout(interval),{checkoutUrl:'https://checkout.stripe.com/c/pay/cs_test_fixture#fragment',interval,subtotalCents:cents});
  assert.equal(sessionCount(),0);
 }
 assert.equal(state.writes,4);
 assert.equal(state.opened,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM paid_subscription_entitlements').get().n,0);
}));
test('incorrect database or disabled Worker fail before creating a session',()=>fakeSystem(async({settings,state,checkout,sessionCount})=>{
 settings.bindings[0].id='other-id';
 await assert.rejects(checkout('month'),/does not bind/);
 settings.bindings[0].id=dbId;state.enable=false;
 await assert.rejects(checkout('month'),/not enabled/);
 assert.equal(state.posted,0);assert.equal(state.writes,0);assert.equal(sessionCount(),0);
}));
test('existing entitlement record blocks starting a new scenario on the same account',()=>fakeSystem(async({sql,state,checkout})=>{
 sql.prepare("INSERT INTO paid_subscription_entitlements VALUES('b6l-sandbox-fixture-01','sub_prior','PRO_BUSINESS',10,20,19)").run();
 await assert.rejects(checkout('month'),/already has an entitlement record/);
 assert.equal(state.writes,0);
}));
test('route failure and impossible live Checkout both remove the temporary session',()=>fakeSystem(async({state,checkout,sessionCount})=>{
 state.checkoutStatus=503;
 await assert.rejects(checkout('month'),/HTTP 503/);
 assert.equal(sessionCount(),0);
 state.checkoutStatus=200;state.livemode=true;
 await assert.rejects(checkout('year'),/HTTP 503/);
 assert.equal(sessionCount(),0);
}));

test('gateway zero-byte stream is accepted but a real request body is rejected',()=>fakeSystem(async({state,checkout,sessionCount})=>{
 state.bodyMode='gateway-empty';
 assert.equal((await checkout('month')).subtotalCents,1499);
 state.bodyMode='unexpected';
 await assert.rejects(checkout('year'),/HTTP 400/);
 assert.equal(state.opened,1);
 assert.equal(sessionCount(),0);
}));

test('accepts the Stripe /g/pay test link, not other paths, query strings or hosts',()=>fakeSystem(async({state,checkout,sessionCount})=>{
 state.checkoutUrl='https://checkout.stripe.com/g/pay/cs_test_fixture#fragment';
 assert.equal((await checkout('month')).checkoutUrl,state.checkoutUrl);
 for(const url of [
  'https://checkout.stripe.com/g/pay/cs_live_fixture#fragment',
  'https://checkout.stripe.com/g/pay/cs_test_fixture/extra',
  'https://checkout.stripe.com/g/pay/cs_test_fixture?redirect=example',
  'https://checkout.stripe.com.example.com/g/pay/cs_test_fixture',
  'https://user@checkout.stripe.com/g/pay/cs_test_fixture',
 ]){
  state.checkoutUrl=url;
  await assert.rejects(checkout('month'),/checkout-verification/);
  assert.equal(sessionCount(),0);
 }
}));
