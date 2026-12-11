import test from 'node:test';
import assert from 'node:assert/strict';
import {refreshPublicFeed,fetchJobtech,JOBTECH_URL} from '../scripts/refresh-public-opportunities.mjs';
import {normalizeJobtech} from '../scripts/normalize-jobtech-opportunities.mjs';
const now=Date.parse('2026-12-03T13:00:00Z');
const job=(id,changes={})=>({id,removed:false,headline:'Musician '+id,occupation:{label:'Musiker'},webpage_url:'https://arbetsformedlingen.se/platsbanken/annonser/'+id,application_deadline:'2027-01-05T00:00:00',workplace_address:{country:'Sverige',municipality:'Stockholm'},...changes});
const editorial={id:'official-au-audition',title:'Audition',country:'Austrália',countryCode:'AU',city:'Perth',source:'WASO',sourceUrl:'https://www.waso.com.au/jobs/one',url:'/oportunidades/ver/?id=official-au-audition',role:'Violinista',description:'Orquestra procura violinista.',expiresAt:'2026-12-30T00:00:00Z',verifiedAt:'2026-12-03T12:00:00Z',verified:true,verificationMethod:'editorial_primary_source'};
const sources=[{name:'Arbetsförmedlingen JobSearch',origin:'https://arbetsformedlingen.se',apiOrigin:'https://jobsearch.api.jobtechdev.se',authorized:true,license:'CC0'},{name:'WASO',origin:'https://www.waso.com.au',authorized:true}];
const {sourceUrl,...preview}=normalizeJobtech({hits:[job('1')]}, now-4000).items[0];
const previous={enabled:true,updatedAt:'2026-12-02T00:00:00Z',items:[{...preview,role:'Músico'}]};
const refresh=(jobtech, extra={})=>refreshPublicFeed({feed:previous,sources,jobtech,now,...extra});
test('identical listings do not generate fake freshness',()=>assert.deepEqual(refresh({total:{value:1},hits:[job('1')]}),{feed:previous,changed:false,added:0,removed:0}));
test('verified addition preserves editorial records from other regions and known roles',()=>{
 const r=refresh({total:{value:2},hits:[job('1'),job('2')]},{editorial:[editorial]});
 assert.equal(r.changed,true); assert.equal(r.added,2);
 assert.ok(r.feed.items.every(x=>!Object.hasOwn(x,'sourceUrl')));
 assert.equal(r.feed.items.find(r=>r.id==='jobtech-1').role,'Músico');
 assert.equal(r.feed.items.find(r=>r.id===editorial.id).countryCode,'AU');
});
test('complete source removes vanished items, partial source preserves known entries',()=>{
 const r=refresh({total:{value:1},hits:[job('2')]});assert.equal(r.removed,1);
 const p=refresh({total:{value:41},hits:Array.from({length:40},(_,i)=>job(String(i+2)))});
 assert.equal(p.removed,0);
});
test('malformed snapshots and unauthorized, duplicate or expired editorial data fail closed',()=>{
 assert.throws(()=>refresh({total:{value:5},hits:[]}));
 assert.throws(()=>refresh({total:{value:1},hits:[null]}));
 for(const patch of [{sourceUrl:'https://example.net/job'},{verified:false},{expiresAt:'2026-11-30T00:00:00Z'}])
  assert.throws(()=>refresh(undefined,{editorial:[{...editorial,...patch}]}));
 assert.throws(()=>refresh(undefined,{editorial:[editorial,{...editorial,id:'official-au-duplicate',url:'/oportunidades/ver/?id=official-au-duplicate'}]}));
});
test('fixed source has exactly one attempt and rejects redirects',async()=>{
 let attempts=0;
 await assert.rejects(fetchJobtech(async (url,options)=>{attempts++;assert.equal(url,JOBTECH_URL);assert.equal(options.redirect,'error');return new Response('',{status:429});}));
 assert.equal(attempts,1);
});
