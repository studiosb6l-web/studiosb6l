import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planMarketing } from '../config/marketing-planner.mjs';
const read = name => JSON.parse(readFileSync(new URL('../config/'+name+'.json', import.meta.url),'utf8'));
const markets=read('marketing-markets'), campaigns=read('marketing-campaigns'), copy=read('marketing-launch-copy');
test('all configured markets produce unique draft campaigns',()=>{
 const drafts=planMarketing(markets,campaigns,copy);
 assert.ok(drafts.length>0);
 assert.equal(new Set(drafts.map(d=>d.id)).size,drafts.length);
 assert.deepEqual([...new Set(drafts.map(d=>d.country))].sort(),markets.markets.map(m=>m.country).sort());
 for(const d of drafts){assert.equal(d.status,'draft');assert.equal(d.publishAllowed,false);assert.equal(d.destination,null);assert.ok(d.blockers.includes('owner_approval'));assert.equal(d.attribution.utm_medium,'organic');}
});
test('unsafe publishing or spending policy fails closed',()=>{
 for(const key of ['paidSpendAllowed','automaticPublishing']){
 assert.throws(()=>planMarketing({...markets,[key]:true},campaigns,copy));
 assert.throws(()=>planMarketing(markets,{...campaigns,[key]:true},copy));
 }
 assert.throws(()=>planMarketing(markets,{...campaigns,requiresOwnerApproval:false},copy));
 assert.throws(()=>planMarketing(markets,campaigns,{...copy,requiresOwnerApproval:false}));
});
