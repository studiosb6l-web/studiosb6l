import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {paidOpportunityLink,PAID_OPPORTUNITY_PATH} from '../cloudflare/paid-opportunity-links.mjs';
import {validateFeed} from '../scripts/validate-music-opportunities.mjs';
import {refreshPublicFeed} from '../scripts/refresh-public-opportunities.mjs';
const request=(q='id=official-test-job',method='GET')=>new Request(ACCOUNT_ORIGIN+PAID_OPPORTUNITY_PATH+'?'+q,{method});
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const account={userId:'fixture',role:'artist',verified:true,disabled:false,mfaVerified:false,expiresAt:Date.now()+120000};
const good=plan=>({plan,paidUntil:Date.now()+120000,paymentVerified:true,disabled:false});
function setup(session,membership,row={source_url:'https://example.test/actual-opening',source_origin:'https://example.test'}){
 let hits=0,bindings;
 const DB={prepare(sql){assert.match(sql,/paid_opportunity_links WHERE id=\? AND expires_at>\?/);return{bind(...b){bindings=b;return{first:async()=>{hits++;return row;}}}}}};
 return {env:{DB,OPPORTUNITY_LINKS_ENABLED:'true'},deps:{resolveSession:async()=>session,loadPaidMembership:async()=>membership},hits:()=>hits,bindings:()=>bindings};
}
test('only an active professional membership can receive the actual link',async()=>{
 for(const [session,membership,status] of [[null,null,401],[{...account,role:'visitor'},good('PRO'),403],[account,null,403],[account,good('INSTITUTIONAL_PREMIUM'),403],[account,{...good('PRO'),paidUntil:Date.now()-1},403],[account,{...good('PRO'),paymentVerified:false},403]]){
   const f=setup(session,membership);const r=await paidOpportunityLink(request(),f.env,f.deps);
   assert.equal(r.status,status);assert.equal(r.headers.get('Location'),null);assert.equal(f.hits(),0);
 }
 for(const plan of ['PRO','MASTER_PRO','PRO_BUSINESS']){
   const f=setup(account,good(plan));const r=await paidOpportunityLink(request(),f.env,f.deps);
   assert.equal(r.status,303);assert.equal(r.headers.get('Location'),'https://example.test/actual-opening');assert.match(r.headers.get('Cache-Control'),/private, no-store/);assert.equal(f.bindings()[0],'official-test-job');
 }
});
test('invalid request, inactive worker, absent record and unsafe targets fail closed',async()=>{
 const f=setup(account,good('PRO'));
 assert.equal((await paidOpportunityLink(request('id=official-test-job&extra=1'),f.env,f.deps)).status,404);
 assert.equal((await paidOpportunityLink(request(undefined,'POST'),f.env,f.deps)).status,405);
 assert.equal((await paidOpportunityLink(request(),{...f.env,OPPORTUNITY_LINKS_ENABLED:'false'},f.deps)).status,503);
 for(const row of [null,{source_url:'http://example.test/job',source_origin:'http://example.test'},{source_url:'https://user:pass@example.test/job',source_origin:'https://example.test'},{source_url:'https://other.test/job',source_origin:'https://example.test'}]){
   const fixture=setup(account,good('PRO'),row),r=await paidOpportunityLink(request(),fixture.env,fixture.deps);
   assert.equal(r.status,404);assert.equal(r.headers.get('Location'),null);
 }
});
test('public feed contains no direct application URLs and automatic updates cannot add unseeded rows',()=>{
 const feed=read('data/music-opportunities.json'),sources=read('data/music-opportunity-sources.json'),now=Date.parse(feed.updatedAt);
 assert.equal(feed.protectedLinks,true);assert.equal(validateFeed(feed,sources,now),true);
 assert.ok(feed.items.every(row=>!Object.hasOwn(row,'sourceUrl')&&new URL(row.sourceOrigin).origin===row.sourceOrigin&&row.url==='/oportunidades/ver/?id='+row.id));
 const source=feed.items.find(i=>i.id.startsWith('official-'));
 const raw={...source,id:'official-unseeded-job',url:'/oportunidades/ver/?id=official-unseeded-job',sourceUrl:source.sourceOrigin+'/hidden-application',verifiedAt:feed.updatedAt};
 assert.throws(()=>validateFeed({...feed,items:[raw]},sources,now),/private destination/);
 assert.equal(refreshPublicFeed({feed,sources,editorial:[raw],now}).feed.items.some(i=>i.id===raw.id),false);
});

test('cross-site arrival preserves the ID without reading the session or disclosing the destination',async()=>{
 const f=setup(account,good('PRO'));
 const cross=new Request(request().url,{headers:{'Sec-Fetch-Site':'cross-site'}});
 const start=await paidOpportunityLink(cross,f.env,{...f.deps,resolveSession(){assert.fail('Cross-site bridge must not attempt access');}});
 assert.equal(start.status,200); assert.equal(start.headers.get('Location'),null); assert.equal(f.hits(),0);
 const markup=await start.text(); assert.match(markup,/href="\/oportunidades\/link\/\?id=official-test-job"/);
 assert.doesNotMatch(markup,/actual-opening/);
 const login=await paidOpportunityLink(request(),f.env,{...f.deps,resolveSession:async()=>null});
 assert.equal(login.status,401); assert.match(await login.text(),/href="\/conta\/"/);
});
