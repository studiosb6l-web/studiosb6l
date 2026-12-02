import assert from 'node:assert/strict';
import {quoteProfessionalCloud as quote} from '../cloudflare/professional-cloud-quote.mjs';
const base={bytes:100e9,freeBytes:0,vatBps:2100,technicalCostCents:400,feeBps:700,fixedFeeCents:30,costsVerified:true};
const q=quote(base);
assert.equal(q.status,'quoted');
assert.equal(q.grossCents,2000);
assert.equal(q.marginCents,1082);
assert.equal(q.cycleDays,30);
assert.equal(quote({...base,costsVerified:false}).status,'blocked');
assert.equal(quote({...base,technicalCostCents:1500}).status,'blocked');
assert.equal(quote({...base,bytes:1e9,technicalCostCents:4}).grossCents,199);
assert.equal(quote({...base,bytes:1e8,freeBytes:1e8,technicalCostCents:0}).status,'free-candidate');
assert.equal(quote({...base,bytes:1e8,freeBytes:1e8,technicalCostCents:1}).status,'blocked');
assert.throws(()=>quote({...base,freeBytes:1e9}),RangeError);
assert.throws(()=>quote({...base,bytes:-1}),RangeError);
console.log('Professional cloud quote policy passed');

for(const costsVerified of ['false','true',1,{},[]])assert.equal(quote({...base,costsVerified}).reason,'unverified-costs');
