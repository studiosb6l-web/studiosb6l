import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifiedRecurringPrice} from '../cloudflare/recurring-price-policy.mjs';
test('only configured active EUR recurring prices with exact amounts qualify',()=>{
 const mapping={price_fixture:{plan:'PRO_BUSINESS',interval:'month'}};
 const price={id:'price_fixture',active:true,currency:'eur',type:'recurring',unit_amount:1499,recurring:{interval:'month',interval_count:1}};
 assert.deepEqual(verifiedRecurringPrice(price,mapping),{plan:'PRO_BUSINESS',interval:'month',amount:1499});
 for(const patch of [{unit_amount:999},{unit_amount:499},{currency:'usd'},{active:false},{id:'unknown'},{type:'one_time'},{recurring:{interval:'year',interval_count:1}},{recurring:{interval:'month',interval_count:2}}])assert.equal(verifiedRecurringPrice({...price,...patch},mapping),null);
 assert.equal(verifiedRecurringPrice(price,{}),null);
});

test('annual business uses the approved annual amount and unsupported tiers fail closed',()=>{
 const price={id:'annual',active:true,currency:'eur',type:'recurring',unit_amount:14990,recurring:{interval:'year',interval_count:1}};
 const mapping={annual:{plan:'PRO_BUSINESS',interval:'year'}};
 assert.deepEqual(verifiedRecurringPrice(price,mapping),{plan:'PRO_BUSINESS',interval:'year',amount:14990});
 assert.equal(verifiedRecurringPrice({...price,unit_amount:9990},mapping),null);
 assert.equal(verifiedRecurringPrice({...price,unit_amount:17988},mapping),null);
 for(const plan of ['MASTER_PRO','PRO_PLUS','INSTITUTIONAL_PREMIUM'])assert.equal(verifiedRecurringPrice(price,{annual:{plan,interval:'year'}}),null);
});

test('rollout guide documents the standard PRO BUSINESS amount without confusing Intermediate',()=>{
 const guide=readFileSync(new URL('../cloudflare/payhip-recurring-rollout.md',import.meta.url),'utf8');
 assert.match(guide, /\| PRO BUSINESS \| — \| 14\.99 EUR \| 149\.90 EUR \|/);
 assert.doesNotMatch(guide, /PRO BUSINESS: 999 cents/);
});
