import test from 'node:test';
import assert from 'node:assert/strict';
import {threeCalendarMonthsAfter,offboardedTrackDecision} from '../cloudflare/ambassador-offboarding-policy.mjs';
const date=s=>Date.parse(s),start=date('2027-01-31T12:15:00Z'),deadline=date('2027-04-30T12:15:00Z');
const base={ownershipVerified:true,revokedAt:start,planState:'confirmed_no_music_plan',approved:true,openOrders:false,sharedObject:false,everSold:false};
test('three calendar months preserve time and use final day of shorter month',()=>{
 assert.equal(threeCalendarMonthsAfter(start),deadline);
 assert.equal(threeCalendarMonthsAfter(date('2027-11-30T12:15:00Z')),date('2028-02-29T12:15:00Z'));
 assert.equal(threeCalendarMonthsAfter(undefined),null);
});
test('with no eligible plan hide immediately and never purge automatically',()=>{
 assert.equal(offboardedTrackDecision(base,start),'retain_hidden');
 assert.equal(offboardedTrackDecision(base,deadline-1),'retain_hidden');
 assert.equal(offboardedTrackDecision(base,deadline),'eligible_for_review');
});
test('reconfirmed eligible paid plan restores only previously approved tracks',()=>{
 assert.equal(offboardedTrackDecision({...base,planState:'active_music_plan'},deadline),'show');
 assert.equal(offboardedTrackDecision({...base,planState:'active_music_plan',approved:false},deadline),'retain_hidden');
});
test('hold on unverified ownership and protect sales, open orders, shared files and unknown evidence',()=>{
 assert.equal(offboardedTrackDecision({...base,ownershipVerified:false},deadline),'hold');
 for(const patch of [{everSold:true},{everSold:null},{openOrders:true},{openOrders:null},{sharedObject:true},{sharedObject:null},{planState:'unknown'}])
  assert.equal(offboardedTrackDecision({...base,...patch},deadline),'retain_hidden');
});
