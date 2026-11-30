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

test('gateway reserves fresh quota for every operation and fails closed',async()=>{
 const {recordReservedOutcome,readReservedOutcomes}=await import('../cloudflare/hive-intelligence-memory.mjs');
 let reservations=0,accesses=0,allowed=true;
 const env={STOP_SERVICE:'false',INTELLIGENCE_MEMORY_ENABLED:'true',INTELLIGENCE_QUOTA_WINDOW:'test',DB:{prepare(sql){return {bind(...args){return {async run(){if(sql.startsWith('UPDATE hive_quota_windows')){reservations++;assert.equal(args[1],'intelligence-d1');assert.equal(args[2],'test');return {meta:{changes:allowed?1:0}};} accesses++;return {success:true,meta:{changes:1}};},async all(){accesses++;return {success:true,results:[]};}};}};}}};
 assert.equal(await recordReservedOutcome(env,e,now),true);
 assert.deepEqual(await readReservedOutcomes(env,now),[]);
 allowed=false;
 assert.equal(await recordReservedOutcome(env,e,now),false);
 assert.equal(await readReservedOutcomes(env,now),null);
 assert.equal(reservations,4);
 assert.equal(accesses,2);
 assert.equal(await readReservedOutcomes({...env,STOP_SERVICE:'true'},now),null);
 assert.equal(reservations,4);
});

test('reserved intelligence uses database evidence rather than caller outcomes',async()=>{
 const {reviewReservedIntelligence}=await import('../cloudflare/hive-intelligence-memory.mjs');
 let allowed=true,calls=0;
 const env={STOP_SERVICE:'false',INTELLIGENCE_MEMORY_ENABLED:'true',INTELLIGENCE_QUOTA_WINDOW:'test',DB:{prepare(sql){calls++;return {bind(){return {async run(){return {meta:{changes:allowed?1:0}}},async all(){return {success:true,results:[{id:e.id,agent:e.agent,observed_at:now,success:1}]}}}}}}}};
 const input={verified:true,stopped:false,health:{verified:true,checks:[{id:'api',kind:'security',status:'healthy'}]},assessment:{ledger:{verified:true,stopped:false,netRevenueCents:0,freeCashCents:0,committedCents:0,spentCents:0},quota:{verified:true,stopped:false,used:0,limit:100}},outcomes:[{...e,agent:'finance'}]};
 const result=await reviewReservedIntelligence(env,input,now);
 assert.equal(result.status,'advisory');
 assert.equal(result.executionAuthorized,false);
 assert.equal(result.agents.find(a=>a.agent==='artists').samples,1);
 assert.equal(result.agents.find(a=>a.agent==='finance').samples,0);
 allowed=false;
 assert.equal((await reviewReservedIntelligence(env,input,now)).status,'review_required');
 const before=calls;
 assert.equal((await reviewReservedIntelligence(env,{...input,verified:false},now)).status,'blocked');
 assert.equal(calls,before);
});
