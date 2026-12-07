import test from 'node:test';
import assert from 'node:assert/strict';
import {PROMOTION_END,storefrontPromotionVisible,assessMusicAdmissionWaiver} from '../cloudflare/year-end-music-promo-policy.mjs';
const startAt=Date.parse('2026-12-10T00:00:00+01:00');
const terms={merchantVerificationComplete:true,startAt,extraCostCents:0,minimumSaleCents:299,minimumContributionCents:1};
const account={buyerKey:'a'.repeat(64),emailVerified:true,role:'artist',disabled:false,hasAdmission:false};
const order={provider:'payhip',merchantVerified:true,currency:'EUR',status:'settled',refundedCents:0,disputed:false,purchasedAt:startAt,totalMusicCents:299,netMusicCents:250,buyerKey:account.buyerKey,redeemed:false};
const assess=(o={},a={},extra={})=>assessMusicAdmissionWaiver({terms,order:{...order,...o},account:{...account,...a},now:order.purchasedAt+5000,...extra});
test('banner requires production verification and expires precisely at midnight in Barcelona',()=>{
  assert.equal(new Date(PROMOTION_END).toISOString(),'2026-12-31T23:00:00.000Z');
  assert.equal(storefrontPromotionVisible(terms,startAt-1),false);
  assert.equal(storefrontPromotionVisible(terms,startAt),true);
  assert.equal(storefrontPromotionVisible(terms,PROMOTION_END-1),true);
  assert.equal(storefrontPromotionVisible(terms,PROMOTION_END),false);
  assert.equal(storefrontPromotionVisible({...terms,merchantVerificationComplete:false},startAt),false);
});
test('settled music purchase for verified buyer waives the fee only, including after banner expiry',()=>{
  assert.deepEqual(assess(),{feeWaivedCents:299,contributionCents:250,planOptional:true});
  assert.equal(assess({}, {}, {now:PROMOTION_END+1})?.feeWaivedCents,299);
  assert.equal(assess({purchasedAt:PROMOTION_END},{},{now:PROMOTION_END+1}),null);
});
test('rejects unpaid, refunded, zero margin, unknown settlement and buyer mismatch',()=>{
  for (const change of [{merchantVerified:false},{status:'pending'},{redeemed:true},{refundedCents:1},{disputed:true},{currency:'USD'},{netMusicCents:null},{netMusicCents:0},{netMusicCents:300},{totalMusicCents:0},{buyerKey:'b'.repeat(64)},{purchasedAt:startAt-1}]) assert.equal(assess(change),null);
  for (const a of [{emailVerified:false},{disabled:true},{role:'visitor'},{hasAdmission:true}]) assert.equal(assess({},a),null);
  assert.equal(assess({}, {}, {terms:{...terms,extraCostCents:250}}),null);
  assert.equal(assess({}, {}, {terms:{...terms,merchantVerificationComplete:false}}),null);
});
