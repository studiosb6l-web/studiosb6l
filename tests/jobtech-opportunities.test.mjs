import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {normalizeJobtech} from '../scripts/normalize-jobtech-opportunities.mjs';
import {validateFeed,validatePublicFeed} from '../scripts/validate-music-opportunities.mjs';
const now=Date.parse('2026-12-01T20:00:00Z');
const row={id:'123',removed:false,occupation:{label:'Musiker'},headline:'Musician vacancy',webpage_url:'https://arbetsformedlingen.se/platsbanken/annonser/123',application_deadline:'2026-12-20T23:59:59',workplace_address:{country:'Sverige',municipality:'Stockholm'},employer:{name:'Official employer',email:'private@example.org'}};
test('official CC0 metadata retains provenance and an internal detail link without contact data',()=>{
 const feed=normalizeJobtech({hits:[row,row]},now);assert.equal(feed.items.length,1);
 const item=feed.items[0];assert.equal(item.city,'Stockholm');assert.equal(item.expiresAt,'2026-12-20T00:00:00.000Z');assert.equal(item.url,'/oportunidades/ver/?id=jobtech-123');assert.equal(JSON.stringify(feed).includes('private@example.org'),false);
 assert.equal(validateFeed(feed,[{name:item.source,authorized:true,origin:'https://arbetsformedlingen.se'}],now),true);
});
test('removed, expired, malformed, redirected and non-Swedish records are excluded',()=>{
 for(const patch of [{occupation:{label:'Unrelated role'}},{removed:true},{id:'../bad'},{webpage_url:row.webpage_url+'#x'},{webpage_url:'https://evil.test/job'},{application_deadline:'invalid'},{application_deadline:'2026-01-01T00:00:00'},{workplace_address:{country:'Unknown'}},{headline:''}])assert.equal(normalizeJobtech({hits:[{...row,...patch}]},now).items.length,0);
 assert.equal(normalizeJobtech({hits:[]},now).enabled,false);
});
test('detail page rejects expired announcements and revoked or credentialed source links',()=>{
 const html=readFileSync(new URL('../oportunidades/ver/index.html',import.meta.url),'utf8');assert.ok(html.includes('/conta/?tipo=visitor#registration-panel'));const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(script);
 const ctx=vm.createContext({URL});vm.runInContext(script.slice(0,script.indexOf('(async()=>')),ctx);
 const {sourceUrl,...item}=normalizeJobtech({hits:[row]},now).items[0],sources=[{name:item.source,authorized:true,origin:'https://arbetsformedlingen.se'}];
 assert.equal(ctx.validOpportunity(item,sources,now),true);
 assert.equal(ctx.validOpportunity({...item,sourceUrl:'https://user:pass@arbetsformedlingen.se/x'},sources,now),false);
 assert.equal(ctx.validOpportunity(item,[{...sources[0],authorized:false}],now),false);
 assert.equal(ctx.validOpportunity({...item,expiresAt:new Date(now).toISOString()},sources,now),false);
});

test('official editorial opportunities use validated IDs and approved provenance without claiming a CC0 licence',()=>{
 const html=readFileSync(new URL('../oportunidades/ver/index.html',import.meta.url),'utf8');
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1],ctx=vm.createContext({URL});
 vm.runInContext(script.slice(0,script.indexOf('(async()=>')),ctx);
 assert.equal(ctx.validOpportunityId('official-br-spcd-dancers-2027'),true);
 for(const id of ['../official-br','official-<script>','javascript:alert(1)','direct:bad'])assert.equal(ctx.validOpportunityId(id),false);
 const feed=JSON.parse(readFileSync(new URL('../data/music-opportunities.json',import.meta.url),'utf8'));
 const sources=JSON.parse(readFileSync(new URL('../data/music-opportunity-sources.json',import.meta.url),'utf8'));
 const verifiedAt=Date.parse(feed.updatedAt);
 assert.equal(validatePublicFeed(feed,sources,verifiedAt),true);
 for(const item of feed.items.filter(r=>r.id.startsWith('official-'))){
  assert.equal(ctx.validOpportunity(item,sources,verifiedAt),true);
  assert.equal(item.verificationMethod,'editorial_primary_source');
  assert.notEqual(sources.find(s=>s.name===item.source).license,'CC0');
 }
});
