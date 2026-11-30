import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarketplaceHandler} from './marketplace-api.js';
const origin='https://www.studiosb6l.com';
test('disabled marketplace never accesses sessions or storage',async()=>{
 const unexpected=()=>{throw Error('unexpected access')};
 const handle=createMarketplaceHandler({db:{prepare:unexpected},authenticate:unexpected});
 const r=await handle(new Request(origin+'/services'));
 assert.equal(r.status,503);
 assert.equal(r.headers.get('Cache-Control'),'no-store');
});
test('foreign-origin mutation rejected before authentication',async()=>{
 const handle=createMarketplaceHandler({enabled:true,authenticate(){throw Error('unexpected authentication')}});
 assert.equal((await handle(new Request(origin+'/services',{method:'POST',headers:{Origin:'https://example.org'}}))).status,403);
});
test('unverified professional cannot create a service',async()=>{
 const handle=createMarketplaceHandler({enabled:true,authenticate:async()=>({id:'artist',verified:false}),db:{prepare(){throw Error('unexpected write')}}});
 const r=await handle(new Request(origin+'/services',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}));
 assert.equal(r.status,403);
});
test('verified professional creates only a draft under server identity',async()=>{
 let args;
 const handle=createMarketplaceHandler({enabled:true,authenticate:async()=>({id:'trusted-professional',verified:true}),db:{prepare(sql){assert.match(sql,/'draft'/);return {bind(...a){args=a;return {run:async()=>({success:true,meta:{changes:1}})}}}}}});
 const r=await handle(new Request(origin+'/services',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({title:'Piano lessons',category:'Education',description:'Individual piano lessons',currency:'EUR',price_from_cents:2000,professional_id:'forged',status:'published'})}));
 assert.equal(r.status,201);assert.equal(args[1],'trusted-professional');assert.equal((await r.json()).status,'draft');
});

test('truthy feature values cannot enable marketplace operations',async()=>{
 for(const enabled of ['false','true',1,{}]){
  const handle=createMarketplaceHandler({enabled,authenticate(){throw Error('unexpected access')}});
  assert.equal((await handle(new Request(origin+'/services'))).status,503);
 }
});
test('oversized streams are cancelled before database access',async()=>{
 let cancelled=false;
 const stream=new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(9000));},cancel(){cancelled=true;}});
 const handle=createMarketplaceHandler({enabled:true,authenticate:async()=>({id:'trusted',verified:true}),db:{prepare(){throw Error('unexpected database access')}}});
 const r=await handle(new Request(origin+'/services',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:stream,duplex:'half'}));
 assert.equal(r.status,413);assert.equal(cancelled,true);
});
test('failed persistence is never reported as a created service',async()=>{
 const handle=createMarketplaceHandler({enabled:true,authenticate:async()=>({id:'trusted',verified:true}),db:{prepare(){return {bind(){return {run:async()=>({success:false,meta:{changes:0}})}}}}}});
 const body={title:'Piano lessons',category:'Education',description:'Individual piano lessons',currency:'EUR',price_from_cents:2000};
 const r=await handle(new Request(origin+'/services',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'unavailable'});
});
test('database failures return a generic response without internal details',async()=>{
 const handle=createMarketplaceHandler({enabled:true,db:{prepare(){throw Error('private database details')}}});
 const r=await handle(new Request(origin+'/services'));assert.equal(r.status,503);
 assert.equal((await r.json()).error,'unavailable');assert.equal(r.headers.get('Cache-Control'),'no-store');
});
