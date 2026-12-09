import test from 'node:test';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const dir=new URL('../cloudflare/stems/client/',import.meta.url),get=name=>fs.readFile(new URL(name,dir),'utf8');

test('bounded WAV stream matches standalone files byte for byte',async()=>{
 const delivery=await get('delivery.js');
 const w0=delivery.indexOf('function softwareWav('),w1=delivery.indexOf('\nfunction asWav(',w0);
 const ctx=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,Int32Array,DataView,Math,Blob,TextEncoder});
 vm.runInContext(await get('engine.js')+'\n'+delivery.slice(w0,w1)+'\n'+await get('wav-formats.js'),ctx);
 for(const depth of [16,24])for(const paged of [false,true]){
  ctx.depth=depth;ctx.paged=paged;
  const {blob,parts,size}=await vm.runInContext(`(async()=>{
   const rate=48000,length=Math.round(rate*2.15), channels=[
    Float32Array.from({length},(_,i)=>.3*Math.sin(i/23)),
    Float32Array.from({length},(_,i)=>-.2*Math.cos(i/17))
   ];
   const pcm=new Uint8Array(wav(channels,rate),44);
   const helpers={windowOf:(r,a,b)=>channels.map(x=>x.subarray(a,b)),softwareWav,wavLayout,pagedChunk:async(_r,a,b,_s,blob)=>
    blob?new Blob([pcm.subarray(a*6,b*6)]):pcm.subarray(a*6,b*6)};
   const snapshot={rate,length,master:channels,pcmBits:depth,sourceInfo:{INAM:'Mesa · Estéreo'}};
   const rec={snapshot,kind:paged?'source':'master',index:0,state:paged?{localResult:true}:undefined};
   const stream=B6LFormats.wavStream(rec,helpers),parts=[];
   for await(const x of stream.chunks())parts.push(x);
   return {blob:await B6LFormats.wav(rec,helpers),parts,size:stream.size};
  })()`,ctx);
  assert.ok(parts.length>=4);
  assert.ok(parts.every(b=>b.byteLength<=48000*2*6));
  const result=Buffer.concat(parts);
  assert.equal(result.length,size);
  assert.deepEqual(result,Buffer.from(await blob.arrayBuffer()));
  assert.equal(result.readUInt16LE(22),2);
  assert.equal(result.readUInt32LE(24),48000);
  assert.equal(result.readUInt16LE(34),depth);
 }
});

test('ZIP descriptors handle bounded streamed entries and cancel partial writes',async()=>{
 const ctx=vm.createContext({ArrayBuffer,Uint8Array,Uint32Array,DataView,Math,Blob,TextEncoder,DOMException});
 vm.runInContext(await get('zip-transport.js'),ctx);
 const bridge=ctx.B6LZip;
 let parts=[],closed=false,aborted=false;
 const handle={async createWritable(){return {write(b){parts.push(Buffer.from(b));},close(){closed=true;},abort(){aborted=true;}};}};
 const rows=[{path:'A.wav',bytes:10},{path:'B.wav',bytes:3}];
 await bridge.writeLocal(handle,rows,row=>({size:row.bytes,async *chunks(){yield new Uint8Array(row.bytes).fill(row.bytes);}}),()=>true);
 const zip=Buffer.concat(parts);
 assert.equal(zip.readUInt32LE(0),0x04034b50);
 assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
 assert.equal(zip.readUInt32LE(35+10),0x08074b50);
 assert.equal(zip.readUInt32LE(35+10+8),10);
 assert.equal(zip.readUInt16LE(zip.length-22+10),2);
 assert.equal(closed,true);
 assert.equal(aborted,false);

 parts=[];closed=false;aborted=false;
 await assert.rejects(bridge.writeLocal(handle,rows,()=>({size:2,async *chunks(){yield new Uint8Array(1);}}),()=>true),/size mismatch/);
 assert.equal(closed,false);
 assert.equal(aborted,true);
 parts=[];closed=false;aborted=false;
 await assert.rejects(bridge.writeLocal(handle,rows,()=>({size:2,async *chunks(){yield new Uint8Array(2);}}),()=>parts.length<2),/revisão mudou/);
 assert.equal(closed,false);
 assert.equal(aborted,true);
});
