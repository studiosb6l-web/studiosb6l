import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTransmissionStatus} from '../cloudflare/transmission-public-status.mjs';
const now=1800000;
const input={plan:'PRO_BUSINESS',hostApproved:true,usage:{usedMs:60000,remainingMs:120000,cost:99},periodEnd:9999999,session:{startedAt:0,expiresAt:2100000,roomId:'private'},available:true,quota:70,stop:false};
test('customer status exposes only allowed fields',()=>{
 assert.deepEqual(publicTransmissionStatus(input,now),{canAttend:true,canHost:true,usedMinutes:1,remainingMinutes:2,renewsAt:9999999,available:true,session:{elapsedSeconds:1800,remainingSeconds:300,warning:true}});
});
test('basic cannot access usage and PRO cannot host',()=>{
 assert.deepEqual(publicTransmissionStatus({plan:'BASIC'},now),{canAttend:false,canHost:false});
 assert.deepEqual(publicTransmissionStatus({...input,plan:'PRO'},now),{canAttend:false,canHost:false});
 assert.equal(publicTransmissionStatus({...input,hostApproved:false},now).canHost,false);
});
test('expired session and invalid balance',()=>{
 assert.equal(publicTransmissionStatus(input,2100000).session,null);
 assert.throws(()=>publicTransmissionStatus({...input,usage:null},now));
});

test('approved 35-minute room shows a warning at 30 minutes and hides expired or oversized rooms',()=>{
 assert.equal(publicTransmissionStatus(input,1799999).session.warning,false);
 assert.equal(publicTransmissionStatus(input,1800000).session.warning,true);
 assert.equal(publicTransmissionStatus(input,2100000).session,null);
 assert.equal(publicTransmissionStatus({...input,session:{startedAt:0,expiresAt:2100001}},now).session,null);
});
