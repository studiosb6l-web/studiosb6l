import test from 'node:test';
import assert from 'node:assert/strict';
import {AGENTS,intelligenceCore} from '../cloudflare/b6l-intelligence-core.mjs';
test('registry has sixteen unique immutable agents',()=>{
 assert.equal(AGENTS.length,16);
 assert.equal(new Set(AGENTS).size,16);
 assert.ok(Object.isFrozen(AGENTS));
});
test('unverified or stopped inputs never authorize execution',()=>{
 for(const input of [{},{verified:true,stopped:true,now:1},{verified:false,stopped:false,now:1}]){
  const result=intelligenceCore(input);
  assert.equal(result.status,'blocked');
  assert.equal(result.executionAuthorized,false);
  assert.deepEqual(result.agents,[]);
 }
});

test('verified advisory aggregates only eligible unique evidence without execution',()=>{
 const now=40*86400000;
 const input={verified:true,stopped:false,now,health:{verified:true,checks:[{id:'api',kind:'security',status:'healthy'}]},assessment:{ledger:{verified:true,stopped:false,netRevenueCents:0,freeCashCents:0,committedCents:0,spentCents:0},quota:{verified:true,stopped:false,used:0,limit:100}}};
 const outcomes=Array.from({length:20},(_,i)=>({id:String(i),agent:'artists',verified:true,aggregateUseAllowed:true,observedAt:now,success:i<15}));
 const result=intelligenceCore({...input,outcomes:[...outcomes,outcomes[0],{...outcomes[0],id:'future',observedAt:now+1},{...outcomes[0],id:'private',aggregateUseAllowed:false},{...outcomes[0],id:'old',observedAt:0}]});
 assert.equal(result.status,'advisory');
 assert.equal(result.executionAuthorized,false);
 assert.equal(result.agents.length,16);
 assert.deepEqual(result.agents.find(a=>a.agent==='artists'),{agent:'artists',samples:20,successes:15,observedSuccessRate:0.75});
 assert.equal(result.agents.find(a=>a.agent==='finance').observedSuccessRate,null);
});
