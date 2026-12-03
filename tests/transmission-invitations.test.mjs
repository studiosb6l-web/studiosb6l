import test from 'node:test';
import assert from 'node:assert/strict';
import {grantRoomInvitation} from '../cloudflare/transmission-invitations.mjs';
const now=1000;
const teacher={disabled:false,plan:'PRO_BUSINESS',paymentVerified:true,paidUntil:2000};
const pupil={...teacher};
const state={stop:false,room:{id:'class',hostAccountId:'teacher',purpose:'lesson',closedAt:null,expiresAt:2000},
 hostGrant:{accountId:'teacher',kind:'teacher',approvedAt:50,revokedAt:null},hostMembership:teacher,recipientMembership:pupil};
function trial(state,patch={}){
 const writes=[];
 const output=grantRoomInvitation({actorAccountId:'teacher',recipientAccountId:'pupil',sessionId:'class',now,...patch,
  store:{atomicInvite:async(_,check)=>{const entry=check(state);if(entry)writes.push(entry);return {allowed:!!entry};}}});
 return {output,writes};
}
test('only the approved owner may authorize a named eligible pupil for that room',async()=>{
 const good=trial(state);
 assert.deepEqual(await good.output,{allowed:true});
 assert.deepEqual(good.writes,[{sessionId:'class',accountId:'pupil',createdAt:now,revokedAt:null}]);
 for(const patch of [{actorAccountId:'pupil',recipientAccountId:'another-pupil'},{actorAccountId:'pupil',recipientAccountId:'teacher'},{actorAccountId:'other-teacher'},{recipientAccountId:'teacher'},{sessionId:'another-room'}]){
  const rejected=trial(state,patch);assert.deepEqual(await rejected.output,{allowed:false});assert.deepEqual(rejected.writes,[]);
 }
});
test('refuses VISITOR, expired subscriptions, unacceptable room state and revoked trainers',async()=>{
 for(const patch of [{recipientMembership:{...pupil,plan:'VISITOR'}},{recipientMembership:{...pupil,paidUntil:now}},{recipientMembership:{...pupil,plan:'MASTER_PRO'}},{recipientMembership:{...pupil,plan:'PRO'}},{recipientMembership:{...pupil,paymentVerified:false}},{recipientMembership:{disabled:false,ambassadorActive:true}},{hostMembership:{...teacher,plan:'PRO'}},
  {room:{...state.room,closedAt:now}},{room:{...state.room,expiresAt:now}},{room:{...state.room,purpose:'concert'}},{hostGrant:{...state.hostGrant,revokedAt:now}},{stop:true}]){
  const rejected=trial({...state,...patch});assert.deepEqual(await rejected.output,{allowed:false});assert.deepEqual(rejected.writes,[]);
 }
 assert.deepEqual(await grantRoomInvitation({actorAccountId:'teacher',recipientAccountId:'pupil',sessionId:'class',now,store:{atomicInvite:async()=>{throw Error('offline');}}}),{allowed:false});
});
