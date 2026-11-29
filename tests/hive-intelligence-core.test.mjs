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
