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

test('WAV comments are explicit, while PCM and the input remain unchanged',async()=>{
 const delivery=await get('delivery.js');
 const w0=delivery.indexOf('function softwareWav('),w1=delivery.indexOf('\nfunction asWav(',w0);
 const ctx=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,Int32Array,DataView,Math,Blob,TextEncoder});
 vm.runInContext(await get('engine.js')+'\n'+delivery.slice(w0,w1),ctx);
 const r=await vm.runInContext(`(async()=>{
  const shell=wav([Float32Array.of(.1,0),Float32Array.of(-.1,0)],48000);
  const input={ICMT:'source note fixture',ISFT:'source tool fixture',INAM:'Title',IART:'Artist'};
  const pcm=new Uint8Array(shell,44),head=shell.slice(0,44);
  const files=[];
  for(const settings of [{},{exportNote:'Studio note'},{exportNote:'Studio note',includeWavSourceComment:true}]){
   files.push(await softwareWav(head,pcm,pcm.length,{...input,...settings},false,true).arrayBuffer());
  }
  return {files,pcm,input};
 })()`,ctx);
 function riff(bytes){
  const b=Buffer.from(bytes),tags={};
  const dataLength=b.readUInt32LE(40),p=44+dataLength;
  assert.equal(b.readUInt32LE(4),b.length-8);
  assert.deepEqual(b.subarray(44,p),Buffer.from(r.pcm));
  assert.equal(b.toString('ascii',p,p+4),'LIST');
  assert.equal(b.toString('ascii',p+8,p+12),'INFO');
  for(let offset=p+12;offset<b.length;){
   const n=b.readUInt32LE(offset+4);
   tags[b.toString('ascii',offset,offset+4)]=b.toString('utf8',offset+8,offset+8+n-1);
   offset+=8+n+(n%2);
  }
  return tags;
 }
 const [automatic,custom,included]=r.files.map(riff);
 assert.equal(automatic.ICMT,undefined);
 assert.equal(custom.ICMT,'Studio note');
 assert.equal(included.ICMT,'source note fixture | Software da fonte: source tool fixture | Studio note');
 for(const tags of [automatic,custom,included]){
  assert.equal(tags.INAM,'Title');assert.equal(tags.IART,'Artist');assert.equal(tags.ISFT,'WWW.STUDIOSB6L.COM');
 }
 assert.equal(r.input.ICMT,'source note fixture');
 assert.match(delivery,/before\(provenanceNotice,exportMetadata\)/);
});

test('WAV export round-trips label and ISRC outside the comment field',async()=>{
 const delivery=await get('delivery.js');
 const w0=delivery.indexOf('function softwareWav('),w1=delivery.indexOf('\nfunction asWav(',w0);
 const ctx=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,Int32Array,DataView,Math,Blob,TextEncoder,TextDecoder});
 vm.runInContext(await get('engine.js')+'\n'+delivery.slice(w0,w1)+'\n'+await get('style-metadata.js'),ctx);
 const r=await vm.runInContext(`(async()=>{
  const shell=wav([Float32Array.of(0,0),Float32Array.of(0,0)],48000);
  const bytes=new Uint8Array(shell,44);
  const output=await softwareWav(shell.slice(0,44),bytes,bytes.length,{
   INAM:'Fixture WAV',IART:'BANDA 6 LATINOS',IPUB:'STUDIOS B6L',TSRC:'ZZ-TST-00-00001',ICMT:'source fixture'
   },false,true).arrayBuffer();
  const invalid=await softwareWav(shell.slice(0,44),bytes,bytes.length,{TSRC:'<invalid>'},false,true).arrayBuffer();
  return {info:B6LMetadata.inspect(output).info,invalid:B6LMetadata.inspect(invalid).info};
 })()`,ctx);
 assert.equal(r.info.TSRC,'ZZTST0000001');
 assert.equal(r.info.IART,'BANDA 6 LATINOS');
 assert.equal(r.info.IPUB,'STUDIOS B6L');
 assert.equal(r.info.ICMT,undefined);
 assert.equal(r.invalid.TSRC,undefined);
});

test('only the master WAV uses the new tags in standalone and ZIP exports',async()=>{
 const delivery=await get('delivery.js');
 const w0=delivery.indexOf('function softwareWav('),w1=delivery.indexOf('const fmt=',w0);
 const ctx=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,Int32Array,DataView,Math,Blob,TextEncoder,TextDecoder,windowOf(){},pagedChunk(){}});
 vm.runInContext(await get('engine.js')+'\n'+delivery.slice(w0,w1)+'\n'+await get('style-metadata.js'),ctx);
 const r=await vm.runInContext(`(async()=>{
  const shell=wav([Float32Array.of(0),Float32Array.of(0)],48000),pcm=new Uint8Array(shell,44);
  const info={ICMT:'Original metadata',TSRC:'ZZTST0000001',IPUB:'Studio',includeWavSourceComment:false};
  const tags=buffer=>B6LMetadata.inspect(buffer).info;
  const cases={};
  for(const rec of [{id:'master',kind:'master'},{id:'voice',kind:'review'},{id:'instrumental',kind:'source'}]){
   const h=wavOptions(rec);
   const one=await h.softwareWav(shell,pcm,pcm.length,info).arrayBuffer();
   const [head,meta]=h.wavLayout(shell,pcm.length,info);
   const zip=await new Blob([head,pcm,meta]).arrayBuffer();
   cases[rec.id]=[tags(one),tags(zip)];
  }
  cases.mp3Input=tags(await softwareWav(shell,pcm,pcm.length,info).arrayBuffer());
  return cases;
 })()`,ctx);
 for(const x of r.master){assert.equal(x.TSRC,'ZZTST0000001');assert.equal(x.IPUB,'Studio');assert.equal(x.ICMT,undefined);}
 for(const x of [...r.voice,...r.instrumental,r.mp3Input]){
  assert.equal(x.TSRC,undefined);assert.equal(x.IPUB,undefined);assert.equal(x.ICMT,'Original metadata');
 }
});
