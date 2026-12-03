import test from 'node:test';
import assert from 'node:assert/strict';
import {grantRoomInvitation,monthlyTransmissionInvitations} from '../cloudflare/transmission-invitations.mjs';
const now=1000;
const teacher={disabled:false,plan:'PRO_BUSINESS',paymentVerified:true,paidUntil:2000};
const pupil={...teacher};
const state={stop:false,monthlyInvitationsUsed:0,room:{id:'class',hostAccountId:'teacher',purpose:'lesson',closedAt:null,expiresAt:2000},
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
test('blocks a fifth selection and denies missing counts',async()=>{
 for(const monthlyInvitationsUsed of [4,5,undefined,-1]){
  const rejected=trial({...state,monthlyInvitationsUsed});
  assert.deepEqual(await rejected.output,{allowed:false});
  assert.deepEqual(rejected.writes,[]);
 }
 assert.equal((await trial({...state,monthlyInvitationsUsed:3}).output).allowed,true);
});
test('refuses VISITOR, expired subscriptions, unacceptable room state and revoked trainers',async()=>{
 for(const patch of [{recipientMembership:{...pupil,plan:'VISITOR'}},{recipientMembership:{...pupil,paidUntil:now}},{recipientMembership:{...pupil,plan:'MASTER_PRO'}},{recipientMembership:{...pupil,plan:'PRO'}},{recipientMembership:{...pupil,paymentVerified:false}},{recipientMembership:{disabled:false,ambassadorActive:true}},{hostMembership:{...teacher,plan:'PRO'}},
  {room:{...state.room,closedAt:now}},{room:{...state.room,expiresAt:now}},{room:{...state.room,purpose:'concert'}},{hostGrant:{...state.hostGrant,revokedAt:now}},{stop:true}]){
  const rejected=trial({...state,...patch});assert.deepEqual(await rejected.output,{allowed:false});assert.deepEqual(rejected.writes,[]);
 }
 assert.deepEqual(await grantRoomInvitation({actorAccountId:'teacher',recipientAccountId:'pupil',sessionId:'class',now,store:{atomicInvite:async()=>{throw Error('offline');}}}),{allowed:false});
});

test('storage blocks a fifth selection across trainers even after revocation and resets next month',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {readFileSync}=await import('node:fs');
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY); INSERT INTO accounts VALUES('teacher'),('other'),('pupil');");
  sql.exec(readFileSync(new URL('../cloudflare/transmission-schema.sql',import.meta.url),'utf8'));
  const start=Date.UTC(2026,11,30), next=Date.UTC(2027,0,1);
  const room=sql.prepare('INSERT INTO transmission_rooms VALUES (?,?,?,?,?,?)');
  const invite=sql.prepare('INSERT INTO transmission_invitations VALUES (?,?,?,NULL)');
  for(let i=0;i<6;i++)room.run('r'+i,'provider'+i,i%2?'other':'teacher',start,start+2100000,start+2100000);
  for(let i=0;i<4;i++)invite.run('r'+i,'pupil',start);
  sql.exec("UPDATE transmission_invitations SET revoked_at=created_at WHERE transmission_id='r0'");
  const db={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)}}}}};
  assert.equal(await monthlyTransmissionInvitations(db,'pupil',start),4);
  assert.equal(await monthlyTransmissionInvitations(db,'pupil',next),0);
  assert.throws(()=>invite.run('r4','pupil',start),/monthly invitation limit/);
  room.run('january','provider-january','teacher',next,next+2100000,next+2100000);
  assert.doesNotThrow(()=>invite.run('january','pupil',next));
 }finally{sql.close();}
});
