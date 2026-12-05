import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/subscription-sandbox-entry.mjs';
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
