import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {quotaDDL} from '../cloudflare/raio-x-export/quota.mjs';
import {reserveRxExport} from '../cloudflare/raio-x-export/route.mjs';
const url='https://account.test/api/rx-export';
const origin=new URL(url).origin;
const now=Date.UTC(2026,11,1)+100,p=Date.UTC(2026,11,1),e=Date.UTC(2027,0,1);
const accountId='trusted-member';
function setup(tier='INTERMEDIATE',ambassadorActive=false){
 const sql=new DatabaseSync(':memory:');sql.exec(quotaDDL);
 const ctx={enabled:true,origin,now:()=>now,rateLimit:async()=>true,
  resolveAccount:async()=>({accountId,ambassadorActive,subscription:{accountId,source:'verified_subscription',status:'active_paid',tier,monthlyQuotaPeriodStart:p,monthlyQuotaPeriodEnd:e}}),
  db:{prepare:s=>({bind:(...args)=>({first:async()=>sql.prepare(s).get(...args)??null})})}};
 return {status:()=>sql.prepare('select used from rx_export_quota').get()?.used??0,ctx};
}
const send=(ctx,value={format:'mp3'},ident=origin)=>reserveRxExport(new Request(url,{method:'POST',headers:{origin:ident,'content-type':'application/json'},body:JSON.stringify(value)}),ctx);
test('disabled, foreign-origin and unverified account fail closed',async()=>{
 const {ctx,status}=setup();
 assert.equal((await send({...ctx,enabled:false})).status,404);
 assert.equal((await send(ctx,{},'https://unknown.test')).status,403);
 assert.equal((await send({...ctx,resolveAccount:async()=>null})).status,401);
 assert.equal((await send({...ctx,rateLimit:async()=>false})).status,429);
 assert.equal(status(),0);
});
test('paid ambassador is blocked before recording even one slot',async()=>{
 const {ctx,status}=setup('PRO_BUSINESS',true);
 const r=await send(ctx,{format:'wav'});
 assert.equal(r.status,403);assert.equal((await r.json()).error,'ambassador_blocked');assert.equal(status(),0);
});
test('media, oversized objects, caller plan claims and wrong formats cannot reserve',async()=>{
 const {ctx,status}=setup('PRO_BUSINESS');
 for(const b of [{format:'wav',plan:'PRO_BUSINESS'},{format:'wav',audio:'ABCD'},{format:'wav',fileName:'x'.repeat(100)}])
  assert.equal((await send(ctx,b)).status,400);
 assert.equal((await send(ctx,{format:'mp3'})).status,403);
 assert.equal((await send(ctx,{format:'wav'})).status,200);assert.equal(status(),1);
});
test('atomic count handles eleven simultaneous approved requests',async()=>{
 const {ctx,status}=setup();const r=await Promise.all(Array.from({length:11},()=>send(ctx)));
 assert.equal(status(),10);assert.equal(r.filter(x=>x.status===200).length,10);assert.equal(r.filter(x=>x.status===409).length,1);
});
