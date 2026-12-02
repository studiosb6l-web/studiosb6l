import test from 'node:test';
import assert from 'node:assert/strict';
import {storageCapacity} from '../cloudflare/global-storage-ceilings.mjs';
const base={freeBytes:0,paidBytes:0,otherBytes:0,providerAllowanceBytes:10000000000,incomingBytes:1,tier:'free',verified:true};
test('free and paid boundaries',()=>{
 assert.equal(storageCapacity({...base,freeBytes:4999999999}),true);
 assert.equal(storageCapacity({...base,freeBytes:5000000000}),false);
 assert.equal(storageCapacity({...base,tier:'paid',paidBytes:4000000000}),false);
});
test('global ceiling and provider reserve',()=>{
 assert.equal(storageCapacity({...base,otherBytes:9000000000}),false);
 assert.equal(storageCapacity({...base,providerAllowanceBytes:1000000000}),false);
 assert.equal(storageCapacity({...base,freeBytes:4999999999,paidBytes:4000000000}),true);
});
test('fails closed on missing or invalid observations',()=>{
 for(const patch of [{verified:false},{otherBytes:undefined},{incomingBytes:-1},{tier:'unknown'},{freeBytes:NaN}])assert.equal(storageCapacity({...base,...patch}),false);
});
