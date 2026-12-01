import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMarketingDashboard } from '../config/marketing-dashboard.mjs';
const read = n => JSON.parse(readFileSync(new URL('../config/'+n+'.json',import.meta.url),'utf8'));
const markets=read('marketing-markets'), campaigns=read('marketing-campaigns'), copy=read('marketing-launch-copy');
test('dashboard aggregates drafts without inventing commercial metrics',()=>{
 const d=buildMarketingDashboard(markets,campaigns,copy);
 assert.equal(d.countries.length,markets.markets.length);
 assert.equal(d.plannedDrafts,d.countries.reduce((sum,c)=>sum+c.plannedDrafts,0));
 assert.equal(d.publicationEnabled,false);
 assert.equal(d.paidSpendEnabled,false);
 assert.equal(d.actualRevenue,null);
 for(const c of d.countries) for(const key of ['actualVisits','verifiedRegistrations','verifiedPaidConversions','verifiedRevenue']) assert.equal(c[key],null);
});
test('dashboard rejects unsafe configuration',()=>{
 assert.throws(()=>buildMarketingDashboard({...markets,paidSpendAllowed:true},campaigns,copy));
});
