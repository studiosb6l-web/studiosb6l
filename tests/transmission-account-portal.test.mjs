import test from 'node:test';
import assert from 'node:assert/strict';
import {accountPortal} from '../cloudflare/account-portal.mjs';

test('video stays hidden even if the old flag is set',async()=>{
 for(const env of [{},{RUNTIME_READY:true},{RUNTIME_READY:true,TRANSMISSIONS_ENABLED:'true'}]){
  const response=accountPortal(env);
  assert.doesNotMatch(await response.text(),/id="transmissionStatus"/);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
 }
});
test('text-class link appears only when the account and paid feature gates are ready',async()=>{
 const config={RUNTIME_READY:true,DB:{},TEXT_CLASSES_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true'};
 for(const patch of [{DB:null},{TEXT_CLASSES_ENABLED:'false'},{PREVIEW_ISOLATED:'true'},{STOP_SERVICE:'true'},{PAID_SUBSCRIPTIONS_VERIFIED:'false'},{RUNTIME_READY:false}])
  assert.doesNotMatch(await accountPortal({...config,...patch}).text(),/href="\/aulas\//);
 assert.match(await accountPortal(config).text(),/href="\/aulas\/"/);
});
