import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandboxSubscriptionCheckout as run,SUBSCRIPTION_SANDBOX_ORIGIN as host} from '../cloudflare/sandbox-subscription-checkout.mjs';
function fixture(interval='month',plan='PRO_BUSINESS'){
 const userId='synthetic-testing-account';
 const monthly={PRO:499,MASTER_PRO:999,PRO_BUSINESS:1499}[plan];
 const minor=interval==='month'?monthly:monthly*10;
 const product={PRO:'b6l_pro',MASTER_PRO:'b6l_intermediate',PRO_BUSINESS:'b6l_business'}[plan];
 const calls={stripe:0,create:0,db:0};
 const flags={admitted:true,role:'artist',livePrice:false,liveCheckout:false,minor};
 const env={SUBSCRIPTION_SANDBOX_ENABLED:'true',SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',
  SUBSCRIPTION_SANDBOX_KEY:'rk_'+'test_'+'SyntheticFixture',
  SUBSCRIPTION_SANDBOX_ACCOUNT_ID:userId,SUBSCRIPTION_SANDBOX_MONTH_PRICE:'price_monthFixture',
  SUBSCRIPTION_SANDBOX_YEAR_PRICE:'price_yearFixture',SUBSCRIPTION_SANDBOX_PRODUCT:product,
  SUBSCRIPTION_SANDBOX_PLAN:plan,
  DB:{prepare(sql){assert.match(sql,/SELECT/);return {bind(id){assert.equal(id,userId);return {async first(){calls.db++;return flags.admitted?{admitted:1}:null;}};}};}}
 };
 const deps={async resolveSession(){return {userId:flags.userId??userId,role:flags.role,verified:true,expiresAt:Date.now()+10000};},
  async checkAuthRate(){return flags.limited||0;},async makeStripe(){
   calls.stripe++;
   return {prices:{async retrieve(id){return {id,livemode:flags.livePrice,active:true,currency:'eur',type:'recurring',unit_amount:flags.minor,billing_scheme:'per_unit',recurring:{interval,interval_count:1},product:{id:product,active:true,livemode:false}};}},
   checkout:{sessions:{async create(p,opts){calls.create++;calls.request=p;calls.idempotency=opts.idempotencyKey;
    return {livemode:flags.liveCheckout,status:'open',payment_status:'unpaid',mode:'subscription',currency:'eur',amount_subtotal:minor,url:flags.url||'https://checkout.stripe.com/c/pay/cs_test_fixture'};}}}};
  }
 };
 const request=({from=host,origin=host,query='',method='POST',body}={})=>new Request(from+'/api/billing/stripe/sandbox-checkout/'+interval+query,{method,headers:{Origin:origin},body});
 return {env,deps,flags,calls,request};
}
for(const [interval,expected] of [['month',1499],['year',14990]])test(interval+' uses the signed-in test account and a verified Stripe sandbox price',async()=>{
 const f=fixture(interval),r=await run(f.request(),f.env,f.deps);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{test:true,checkoutUrl:'https://checkout.stripe.com/c/pay/cs_test_fixture',interval,subtotalCents:expected});
 assert.equal(f.calls.request.client_reference_id,f.env.SUBSCRIPTION_SANDBOX_ACCOUNT_ID);
 assert.deepEqual(f.calls.request.subscription_data.metadata,{flow:'b6l-subscription-sandbox',account_id:f.env.SUBSCRIPTION_SANDBOX_ACCOUNT_ID});
 assert.equal(f.calls.request.line_items[0].price,f.env[interval==='month'?'SUBSCRIPTION_SANDBOX_MONTH_PRICE':'SUBSCRIPTION_SANDBOX_YEAR_PRICE']);
 assert.ok(!('customer_email'in f.calls.request));assert.match(f.calls.idempotency,/^b6l-sandbox-/);
});
test('blocks production, wrong origins, disabled or live configuration and client overrides before API calls',async()=>{
 const f=fixture();
 for(const [req,status,env] of [
  [f.request({from:'https://studiosb6l-artists-api.studiosb6l.workers.dev'}),404,f.env],
  [f.request({origin:'https://example.com'}),403,f.env],
  [f.request({query:'?price=override'}),400,f.env],
  [f.request({body:'{}'}),400,f.env],
  [f.request({method:'GET'}),405,f.env],
  [f.request(),503,{...f.env,SUBSCRIPTION_SANDBOX_ENABLED:'false'}],
  [f.request(),503,{...f.env,SUBSCRIPTION_SANDBOX_KEY:'rk_'+'live_'+'SyntheticFixture'}],
  [f.request(),503,{...f.env,STOP_SERVICE:'true'}]
 ])assert.equal((await run(req,env,f.deps)).status,status);
 assert.equal(f.calls.stripe,0);assert.equal(f.calls.db,0);
});
test('a streamed empty POST is equivalent to a POST without a body',async()=>{
 const f=fixture();
 const body=new ReadableStream({start(controller){controller.close();}});
 const request=new Request(host+'/api/billing/stripe/sandbox-checkout/month',{
  method:'POST',headers:{Origin:host},body,duplex:'half'
 });
 assert.equal((await run(request,f.env,f.deps)).status,200);
});
test('refuses other users, visitors, accounts without admission and rate-limited requests',async()=>{
 const f=fixture();f.flags.userId='different-test-user';
 assert.equal((await run(f.request(),f.env,f.deps)).status,403);
 delete f.flags.userId;f.flags.role='visitor';
 assert.equal((await run(f.request(),f.env,f.deps)).status,403);
 f.flags.role='artist';f.flags.admitted=false;
 assert.equal((await run(f.request(),f.env,f.deps)).status,403);
 f.flags.limited=429;
 assert.equal((await run(f.request(),f.env,f.deps)).status,429);
 assert.equal(f.calls.stripe,0);
});
test('rejects price drift or live prices before creation and refuses unexpected return links',async()=>{
 const f=fixture('year');f.flags.minor=17988;
 assert.equal((await run(f.request(),f.env,f.deps)).status,503);
 f.flags.minor=14990;f.flags.livePrice=true;
 assert.equal((await run(f.request(),f.env,f.deps)).status,503);
 assert.equal(f.calls.create,0);
 f.flags.livePrice=false;f.flags.liveCheckout=true;
 assert.equal((await run(f.request(),f.env,f.deps)).status,503);
 f.flags.liveCheckout=false;f.flags.url='https://example.com/c/pay/cs_test_fixture';
 assert.equal((await run(f.request(),f.env,f.deps)).status,503);
});
test('worker routes explicitly dispatch only the two sandbox intervals',()=>{
 const entry=readFileSync(new URL('../cloudflare/artists-api-entry.mjs',import.meta.url),'utf8');
 assert.match(entry,/if\(path==='\/api\/billing\/stripe\/sandbox-checkout\/month'\|\|path==='\/api\/billing\/stripe\/sandbox-checkout\/year'\)return sandboxSubscriptionCheckout/);
});

for(const [interval,expected] of [['month',999],['year',9990]])test('Intermédio uses its own exact sandbox price for '+interval,async()=>{
 const f=fixture(interval,'MASTER_PRO');
 const result=await run(f.request(),f.env,f.deps);
 assert.equal(result.status,200);
 assert.equal((await result.json()).subtotalCents,expected);
});

for(const [interval,expected] of [['month',499],['year',4990]])test('PRO uses its own exact sandbox price for '+interval,async()=>{
 const f=fixture(interval,'PRO');
 const result=await run(f.request(),f.env,f.deps);
 assert.equal(result.status,200);
 assert.equal((await result.json()).subtotalCents,expected);
});

test('accepts the newer official test checkout path and rejects non-test sessions',async()=>{
 const f=fixture();
 f.flags.url='https://checkout.stripe.com/g/pay/cs_test_fixture#fixture';
 const result=await run(f.request(),f.env,f.deps);
 assert.equal(result.status,200);
 f.flags.url='https://checkout.stripe.com/g/pay/cs_live_fixture';
 assert.equal((await run(f.request(),f.env,f.deps)).status,503);
});
