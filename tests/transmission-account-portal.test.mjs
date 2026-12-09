import test from 'node:test';
import assert from 'node:assert/strict';
import {accountPortal} from '../cloudflare/account-portal.mjs';

test('video status UI stays hidden even if the old flag is set',async()=>{
 for(const env of [{},{RUNTIME_READY:true},{RUNTIME_READY:true,TRANSMISSIONS_ENABLED:'true'}]){
  assert.doesNotMatch(await accountPortal(env).text(),/id="transmissionStatus"/);
 }
});

test('private text-class link is hidden until a signed-in eligibility check and preserves billing',async()=>{
 const config={RUNTIME_READY:true,DB:{},TEXT_CLASSES_ENABLED:'true',TEXT_CLASSES_CAPACITY_VERIFIED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true'};
 for(const patch of [{DB:null},{TEXT_CLASSES_ENABLED:'false'},{TEXT_CLASSES_CAPACITY_VERIFIED:'false'},{PREVIEW_ISOLATED:'true'},{STOP_SERVICE:'true'},{PAID_SUBSCRIPTIONS_VERIFIED:'false'},{RUNTIME_READY:false}])
  assert.doesNotMatch(await accountPortal({...config,...patch}).text(),/href="\/aulas\//);
 const response=accountPortal(config), html=await response.text();
 assert.match(html,/id="private-text-classes-link" hidden/);
 assert.match(html,/fetch\('\/api\/text-classes\/status'/);
 assert.match(html,/id="subscriptionAccount"/);
 const nonce=html.match(/<script nonce="([^"]+)">/)[1];
 assert.ok(response.headers.get('Content-Security-Policy').includes("'nonce-"+nonce+"'"));
 for(const script of html.matchAll(/<script nonce="[^"]+">([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script[1]));
});
