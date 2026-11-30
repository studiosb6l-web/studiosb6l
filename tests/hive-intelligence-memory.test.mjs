import test from 'node:test';
import assert from 'node:assert/strict';
import {recordOutcome,readOutcomes} from '../cloudflare/hive-intelligence-memory.mjs';
const now=100000;
const permit={verified:true,reserved:true,service:'intelligence-d1',expiresAt:now+100};
const e={id:'a'.repeat(64),agent:'artists',observedAt:now,success:true,verified:true,aggregateUseAllowed:true};
test('disabled memory never touches database',async()=>{
 const env={DB:{prepare(){throw Error('unexpected database access')}},STOP_SERVICE:'true'};
 assert.equal(await recordOutcome(env,permit,e,now),false);
 assert.equal(await readOutcomes(env,permit,now),null);
});
test('verified outcome is stored once and read as aggregate evidence',async()=>{
 let saved;
 const env={STOP_SERVICE:'false',INTELLIGENCE_MEMORY_ENABLED:'true',DB:{prepare(sql){return {bind(...args){return {async run(){if(saved)return {success:true,meta:{changes:0}};saved={id:args[0],agent:args[1],observed_at:args[2],success:args[3]};return {success:true,meta:{changes:1}}},async all(){return {success:true,results:[saved]}}}}}}}};
 assert.equal(await recordOutcome(env,permit,e,now),true);
 assert.equal(await recordOutcome(env,permit,e,now),false);
 assert.deepEqual(await readOutcomes(env,permit,now),[e]);
 assert.equal(await recordOutcome(env,{...permit,expiresAt:now},e,now),false);
 assert.equal(await recordOutcome(env,permit,{...e,verified:false},now),false);
});


test('memory refuses preview, unreserved quota, invalid IDs and stale evidence',async()=>{
 let calls=0;
 const env={STOP_SERVICE:'false',INTELLIGENCE_MEMORY_ENABLED:'true',DB:{prepare(){calls++;throw Error('unexpected database access')}}};
 for(const [settings,permission,evidence] of [
  [{PREVIEW_ISOLATED:'true'},permit,e],
  [{},{...permit,reserved:false},e],
  [{},{...permit,service:'other'},e],
  [{},permit,{...e,id:'invalid'}],
  [{},permit,{...e,observedAt:now+1}],
  [{},permit,{...e,aggregateUseAllowed:false}]
 ]) assert.equal(await recordOutcome({...env,...settings},permission,evidence,now),false);
 assert.equal(calls,0);
});
