import test from 'node:test';
import fs from 'node:fs/promises';import vm from 'node:vm';import assert from 'node:assert/strict';
const dir=new URL('../cloudflare/stems/client/',import.meta.url),get=name=>fs.readFile(new URL(name,dir),'utf8');
const src=await get('console.js'),ci=src.indexOf('  function muteFactor('),cj=src.indexOf("  const graphIds=");
const d=await get('delivery.js'),di=d.indexOf('function softwareWav('),dj=d.indexOf('\nfunction ',di+1);
const globals={Float32Array,Float64Array,ArrayBuffer,Uint8Array,Int32Array,DataView,Math,Blob,TextEncoder,console};
const ctx=vm.createContext({...globals,db:v=>20*Math.log10(Math.max(v,1e-8))});
vm.runInContext(await get('engine.js')+'\n'+src.slice(ci,cj)+'\n'+d.slice(di,dj)+'\n'+await get('wav-formats.js'),ctx);
test('Mesa uses measured stereo data and preserves WAV alignment through a cut',async()=>{
const n=192000,rate=48000,zero=new Float32Array(n),fmt=x=>Number(x.toFixed(5)),db=v=>20*Math.log10(v);
function tone(freq,amp,n=192000,phase=0){return Float32Array.from({length:n},(_,i)=>amp*Math.sin(i*2*Math.PI*freq/rate+phase))}
const sine=tone(1000,.5),inv=sine.map(x=>-x);
const prep=(l,r)=>({n:l.length,rate,gain:1,original:{data:l,right:r},list:[{left:l,right:r,leftGain:1,rightGain:1,edits:[]}]});
const all=[];
for(const [kind,l,r] of [['Silence',zero,zero],['1 kHz stereo',sine,sine],['1 kHz L only',sine,zero],['1 kHz R only',zero,sine],['1 kHz antiphase',sine,inv],['250 Hz stereo',tone(250,.5),tone(250,.5)],['250 Hz antiphase',tone(250,.5),tone(250,.5).map(x=>-x)]]) {
 ctx.s=prep(l,r);ctx.pair=[l,r];const {levels,crest,bands,confidence,pitch,bins,tempo}=vm.runInContext(`(()=>{const a=series(s),p=process(pair,'std',1,'faithful');return {levels:a.levels[0],crest:a.crest[0],bands:spectral(s,0,s.n/s.rate)[0],confidence:p.graphAnalysis.pitch[0]?.confidence||0,pitch:p.graphAnalysis.pitch[0]?.hz||0,bins:Math.max(...waveBins(p.tracks[0])),tempo:p.graphAnalysis.bpm};})()`,ctx);
 const ix=bands.indexOf(Math.max(...bands));const actual={signal:kind,rms_dBFS:fmt(levels[0]),crest_dB:fmt(crest[0]),spectrum_max_dB:fmt(bands[ix]),band_Hz:fmt(50*400**(ix/60)),confidence:fmt(confidence),note_Hz:fmt(pitch),waveform:fmt(bins),tempo};
 all.push(actual);
}
assert.equal(all[0].tempo,null);assert.equal(all[0].confidence,0);
for(const i of [1,2,3,4]){
 assert.ok(Math.abs(all[i].rms_dBFS-([2,3].includes(i)?-12.0412:-9.0309))<.001);
 assert.ok(Math.abs(all[i].spectrum_max_dB-all[i].rms_dBFS)<.015);
 assert.equal(all[i].band_Hz,1000);assert.equal(all[i].waveform,.5);assert.equal(all[i].note_Hz,1000);assert.equal(all[i].tempo,null);
}
ctx.high=tone(12000,.5);assert.equal(vm.runInContext('displayAnalysis([high,high],48000).pitch[0]',ctx),null);
ctx.pulse=Float32Array.from({length:rate*6},(_,i)=>i%(rate/2)<rate/10?.4*Math.sin(i*2*Math.PI*250/rate):0);
assert.equal(vm.runInContext('displayAnalysis([pulse,pulse],48000).bpm',ctx),120);
const ali=tone(1000,.5,196608);ctx.s=prep(ali,ali);
const alias=vm.runInContext('series(s)',ctx);assert.ok(alias.levels[0].every(v=>Math.abs(v+9.0309)<.001));
ctx.cl=tone(1000,.99);ctx.cr=tone(1000,.75);ctx.imp=tone(12000,.99,48000,Math.PI/4);ctx.no=new Float32Array(48000);
const run=vm.runInContext(`(()=>{const t=process([cl,cr],'std',1,'faithful').tracks;t[0].flags.push({start:0.75,end:1.0,action:'cortar'});const gain=headroom(t),m=renderSession(t,gain);return {m,gain,crc:cl,nonZeroBefore:!!m.master[0].subarray(35520,36000).find(v=>v!==0),nonZeroAfter:!!m.master[0].subarray(48000,48480).find(v=>v!==0),silent:m.master[0].slice(36000,48000).every(v=>v===0)&&m.master[1].slice(36000,48000).every(v=>v===0),sourceIndex:cl[48012],finalIndex:m.master[0][48012],other:renderSession(process([imp,no],'std',1,'faithful').tracks,1).peak};})()`,ctx);
assert.equal(run.m.length,n);assert.equal(run.m.rate,rate);assert.equal(run.silent,true);assert.equal(run.nonZeroBefore,true);assert.equal(run.nonZeroAfter,true);assert.ok(Math.abs(run.sourceIndex*run.gain-run.finalIndex)<1e-6);assert.ok(run.m.peak<=.79431);
ctx.master=run.m;
const file=await vm.runInContext(`B6LFormats.wav({kind:'master',snapshot:master},{windowOf:(r,a,b)=>r.snapshot.master.map(ch=>ch.subarray(a,b)),softwareWav})`,ctx);
const buffer=await file.arrayBuffer(), header=new DataView(buffer);
assert.equal(new TextDecoder().decode(buffer.slice(0,4)),'RIFF');
assert.equal(header.getUint16(22,true),2);
assert.equal(header.getUint32(24,true),48000);
assert.equal(header.getUint16(34,true),24);
assert.equal(header.getUint32(40,true),192000*6);
const signal=new Uint8Array(buffer,44+36000*6,12000*6);
assert.ok(signal.every(x=>x===0));
});
