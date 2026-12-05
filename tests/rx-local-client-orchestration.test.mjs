import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalRxExport} from '../cloudflare/raio-x-export/local-client-orchestration.mjs';

function fixture(){
 const calls=[];
 const file=new Blob(['synthetic local audio']);
 const decoded=new Uint8Array([19,77]);
 const video=new Blob(['test double output']);
 const state={allowed:true,format:'mp3',remaining:1,failRender:false};
 const receipts=new Set();
 const service=createLocalRxExport({
  checkAccess:async request=>{calls.push(['check',request]);return {...state};},
  reserveOnce:async request=>{
   calls.push(['reserve',request]);
   if(!state.allowed||state.format!==request.format)return {ok:false,reason:'paid_subscription_required'};
   if(!receipts.has(request.operationId)){
    if(!state.remaining)return {ok:false,reason:'quota_exhausted'};
    receipts.add(request.operationId);
    state.remaining--;
   }
   return {ok:true};
  },
  openLocalFile:async format=>{calls.push(['picker',format]);return file;},
  decodeLocalFile:async(input,format)=>{calls.push(['decode',input,format]);return decoded;},
  renderLocalVideo:async(input,format)=>{
   calls.push(['render',input,format]);
   return state.failRender?null:video;
  },
  newOperationId:()=> 'e39157b2-6f43-4efb-9656-4706dc54c10b'
 });
 return {calls,file,decoded,video,state,service};
}
test('deny file picker and decoders before access, exact format and quota checks',async()=>{
 const {calls,state,service}=fixture();
 state.allowed=false;
 assert.equal((await service.select('mp3')).reason,'access_denied');
 state.allowed=true;
 assert.equal((await service.select('wav')).reason,'access_denied');
 state.remaining=0;
 assert.equal((await service.select('mp3')).reason,'quota_unavailable');
 assert.deepEqual(calls.map(c=>c[0]),['check','check','check']);
 assert.equal((await service.export()).reason,'select_file_first');
});
test('only plan-approved operation metadata crosses server adapters; local bytes reach renderer only',async()=>{
 const {calls,state,file,decoded,video,service}=fixture();
 assert.equal((await service.select('mp3')).ok,true);
 const result=await service.export();
 assert.deepEqual(result,{ok:true,video});
 assert.equal(state.remaining,0);
 assert.deepEqual(calls.map(c=>c[0]),['check','picker','check','decode','reserve','render','check']);
 assert.deepEqual(calls[3],['decode',file,'mp3']);
 assert.deepEqual(calls[5],['render',decoded,'mp3']);
 for(const [what,payload] of calls.filter(c=>['check','reserve'].includes(c[0])))
  assert.deepEqual(Object.keys(payload).sort(),what==='check'?['format']:['format','operationId']);
 assert.equal((await service.export()).reason,'select_file_first');
});
test('retry reuses its reservation after the last slot; revocation blocks the renderer on retry',async()=>{
 const {calls,state,video,service}=fixture();
 assert.equal((await service.select('mp3')).ok,true);
 state.failRender=true;
 assert.equal((await service.export()).reason,'export_failed');
 assert.equal(state.remaining,0);
 state.failRender=false;
 assert.deepEqual(await service.export(),{ok:true,video});
 assert.equal(new Set(calls.filter(c=>c[0]==='reserve').map(c=>c[1].operationId)).size,1);

 const second=fixture();
 await second.service.select('mp3');
 second.state.failRender=true;
 assert.equal((await second.service.export()).reason,'export_failed');
 second.state.allowed=false;
 assert.equal((await second.service.export()).reason,'paid_subscription_required');
 assert.equal(second.calls.filter(c=>c[0]==='render').length,1);
});
test('access lost in picker prevents decode; access lost during render discards the video',async()=>{
 const opts={
  checkAccess:async()=>({allowed:active,format:'wav',remaining:1}),
  reserveOnce:async()=>({ok:true}),
  openLocalFile:async()=>{if(revokeWhilePicking)active=false;return new Blob();},
  decodeLocalFile:async()=>{decodes++;return {};},
  renderLocalVideo:async()=>{active=false;return new Blob(['synthetic video']);}
 };
 let active=true,revokeWhilePicking=true,decodes=0;
 const service=createLocalRxExport(opts);
 assert.equal((await service.select('wav')).reason,'access_denied');
 assert.equal(decodes,0);
 active=true;revokeWhilePicking=false;
 assert.equal((await service.select('wav')).ok,true);
 assert.deepEqual(await service.export(),{ok:false,reason:'access_denied'});
 assert.equal((await service.export()).reason,'select_file_first');
});
