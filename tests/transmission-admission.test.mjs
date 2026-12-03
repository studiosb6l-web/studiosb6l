import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveTransmission} from '../cloudflare/transmission-admission.mjs';
const now=1000;
const state={providerProtection:{noOverages:true,forcedMediaCutoff:true,checkedAt:1,validUntil:now+2100000},hostGrant:{accountId:'a',kind:'teacher',approvedAt:1,revokedAt:null},purpose:'lesson',stop:false,metricsFresh:true,metrics:[{used:60,reserved:9,requested:1,freeLimit:100}],membership:{disabled:false,plan:'PRO_BUSINESS',paymentVerified:true,paidUntil:1e8},activeElsewhere:false,hostBudgetAvailable:true,usedMinutes:0,reservedMinutes:0,monthlySessions:0,weeklySessions:0};
const run=s=>reserveTransmission({accountId:'a',sessionId:'s',action:'host',now,store:{atomicReserve:async(_,check)=>{const reservation=check(s);return reservation?{allowed:true,...reservation}:{allowed:false};}}});
test('host admission limits duration and participants',async()=>{
 assert.deepEqual(await run(state),{allowed:true,maxParticipants:20,expiresAt:now+35*60000,warningAt:now+30*60000});
});
test('host admission denies STOP, stale metrics, exhausted budget and quota overflow',async()=>{
 for(const s of [{...state,stop:true},{...state,metricsFresh:false},{...state,hostBudgetAvailable:false},{...state,metrics:[{used:70,reserved:0,requested:1,freeLimit:100}]}])assert.deepEqual(await run(s),{allowed:false});
 assert.deepEqual(await reserveTransmission({}),{allowed:false});
});

test('atomic host admission suspends new rooms at weekly, monthly or reserved minute limits',async()=>{
 for(const patch of [{weeklySessions:2},{monthlySessions:4},{monthlySessions:undefined},{weeklySessions:-1},{usedMinutes:106},{usedMinutes:105,reservedMinutes:1}])assert.deepEqual(await run({...state,...patch}),{allowed:false});
 assert.equal((await run({...state,weeklySessions:1,monthlySessions:3,usedMinutes:105})).allowed,true);
});
test('atomic attendee admission caps time remaining and denies exhausted counts or unauthorised plans',async()=>{
 const startedAt=0,member={disabled:false,paymentVerified:true,paidUntil:1e8,plan:'PRO_BUSINESS'};
 const join=s=>reserveTransmission({accountId:'a',sessionId:'s',action:'join',now,store:{atomicReserve:async(_,check)=>{const r=check(s);return r?{allowed:true,...r}:{allowed:false};}}});
 const current={...state,membership:member,startedAt,invitation:{accountId:'a',sessionId:'s',createdAt:0,revokedAt:null},activeElsewhere:false,cooldownUntil:0,participantCount:19,weeklyLessonsUsed:0,monthlyLessonsUsed:3,usedMinutes:105};
 assert.deepEqual(await join(current),{allowed:true,expiresAt:2100000});
 for(const patch of [{providerProtection:null},{invitation:null,invited:true},{invitation:{...current.invitation,accountId:'other'}},{invitation:{...current.invitation,sessionId:'other'}},{invitation:{...current.invitation,revokedAt:1}},{participantCount:20},{monthlyLessonsUsed:4},{weeklyLessonsUsed:2},{usedMinutes:106},{reservedMinutes:undefined},{membership:{...member,plan:'VISITOR'}},{membership:{...member,plan:'MASTER_PRO'}},{membership:{...member,plan:'PRO'}},{membership:{...member,paymentVerified:false}},{membership:{...member,paidUntil:now}},{membership:{disabled:false,ambassadorActive:true}},{startedAt:now-2100000}])assert.deepEqual(await join({...current,...patch}),{allowed:false});
});

test('only an approved teacher or trainer can host a private lesson or training',async()=>{
 const good={...state.hostGrant};
 for(const purpose of ['lesson','training'])
  for(const kind of ['teacher','trainer'])assert.equal((await run({...state,purpose,hostGrant:{...good,kind}})).allowed,true);
 for(const category of ['musician','singer','dancer','band','actor','audio_engineer','school','conservatory','company','conductor']){
  assert.deepEqual(await run({...state,hostGrant:null,membership:{...state.membership,category}}),{allowed:false});
  assert.deepEqual(await run({...state,hostGrant:{...good,kind:category}}),{allowed:false});
 }
 for(const change of [{hostGrant:{...good,accountId:'another'}},{hostGrant:{...good,revokedAt:2}},{hostGrant:{...good,approvedAt:now+1}},{hostGrant:undefined},{purpose:'concert'},{purpose:undefined}])
  assert.deepEqual(await run({...state,...change}),{allowed:false});
});

test('room stays closed without independent provider protections for the whole call',async()=>{
 const good=state.providerProtection;
 for(const providerProtection of [null,{...good,noOverages:false},{...good,forcedMediaCutoff:false},{...good,checkedAt:now+1},{...good,validUntil:now+2099999},{...good,validUntil:Infinity}]){
  assert.deepEqual(await run({...state,providerProtection}),{allowed:false});
 }
 assert.equal((await run(state)).allowed,true);
});
