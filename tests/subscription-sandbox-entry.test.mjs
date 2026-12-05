import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { isCheckoutTestWindowOpen } from '../cloudflare/subscription-sandbox-entry.mjs';
test('sandbox health without opening billing, public, auth, or production endpoints',async()=>{
 const base='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
 const env={STOP_SERVICE:'true',SUBSCRIPTION_SANDBOX_ENABLED:'false',DB:{},SUBSCRIPTION_SANDBOX_DB:{}};
 const r=await worker.fetch(new Request(base+'/health'),env);
 assert.equal(r.status,200);
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await r.json(),{service:'studiosb6l-artists-api-sandbox',mode:'sandbox',checkoutEnabled:false,databaseBindings:true});
 for(const path of ['/api/billing/stripe/sandbox-checkout/month','/api/billing/stripe/sandbox-checkout/year','/api/billing/stripe/sandbox-checkout/webhook','/api/billing/payhip/webhook','/api/auth/login','/administracao/']){
   assert.equal((await worker.fetch(new Request(base+path,{method:'POST'}),env)).status,404);
 }
 assert.equal((await worker.fetch(new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/health'),env)).status,404);
});

test('isolated checkout must have a bounded current test-only window',async()=>{
 const now=Date.now();
 const configured={STOP_SERVICE:'false',SUBSCRIPTION_SANDBOX_ENABLED:'true',
  SUBSCRIPTION_SANDBOX_DB_VERIFIED:'true',SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED:'true',DB:{},SUBSCRIPTION_SANDBOX_DB:{},
  SUBSCRIPTION_SANDBOX_KEY:'rk_test_Fixture',SUBSCRIPTION_SANDBOX_WEBHOOK_KEY:'rk_test_Webhook',
  SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET:'whsec_Fixture',SUBSCRIPTION_SANDBOX_WINDOW_START_MS:String(now-1000),
  SUBSCRIPTION_SANDBOX_WINDOW_END_MS:String(now+60000)};
 assert(isCheckoutTestWindowOpen(configured,now));
 for(const patch of [
  {STOP_SERVICE:'true'}, {SUBSCRIPTION_SANDBOX_WINDOW_START_MS:'0'},
  {SUBSCRIPTION_SANDBOX_WINDOW_END_MS:String(now)}, {SUBSCRIPTION_SANDBOX_WINDOW_END_MS:String(now+31*60*1000)},
  {SUBSCRIPTION_SANDBOX_KEY:'sk_live_NotAllowed'}, {SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET:''},
  {SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED:'false'}, {SUBSCRIPTION_SANDBOX_DB:false},
 ]) assert.equal(isCheckoutTestWindowOpen({...configured,...patch},now),false);
 const base='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
 const response=await worker.fetch(new Request(base+'/health'),configured);
 assert.equal((await response.json()).checkoutEnabled,true);
 for(const path of ['/api/auth/login','/conta/','/api/billing/stripe/sandbox-checkout/no-plan'])
  assert.equal((await worker.fetch(new Request(base+path,{method:'POST'}),configured)).status,404);
});

test('Stripe return is public without private billing information or an active window',async()=>{
 const base='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
 const response=await worker.fetch(new Request(base+'/conta/?session_id=cs_test_untrusted'),{});
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');
 const html=await response.text();
 assert.match(html,/href="\/conta\/faturacao\//);
 assert.doesNotMatch(html,/cs_test_untrusted|invoice\.stripe\.com/);
 assert.equal((await worker.fetch(new Request(base+'/conta/faturacao/'),{})).status,404);
});
