import test from 'node:test';
import assert from 'node:assert/strict';
import {storagePaymentEligible} from '../cloudflare/storage-payment-policy.mjs';
const now=1000;
const quote={id:'q1',accountId:'a1',currency:'eur',totalCents:199,netRevenueCents:150,costCents:90,expiresAt:2000};
const payment={id:'pi_test_fixture',verified:true,livemode:true,status:'succeeded',revoked:false,accountId:'a1',quoteId:'q1',currency:'eur',amountReceived:199,paidThrough:3000};
const base={payment,quote,accountId:'a1',now};
test('accepts verified payment at exact margin threshold',()=>assert.equal(storagePaymentEligible(base),true));
test('rejects invalid payment evidence',()=>{
 for(const patch of [{verified:false},{livemode:false},{status:'processing'},{revoked:true},{accountId:'a2'},{quoteId:'q2'},{amountReceived:198},{currency:'usd'},{paidThrough:now}])
 assert.equal(storagePaymentEligible({...base,payment:{...payment,...patch}}),false);
});
test('rejects expired quote and inadequate margin',()=>{
 for(const patch of [{expiresAt:now},{costCents:91},{netRevenueCents:0},{totalCents:198}])
 assert.equal(storagePaymentEligible({...base,quote:{...quote,...patch}}),false);
});
test('rejects missing evidence',()=>assert.equal(storagePaymentEligible(),false));
