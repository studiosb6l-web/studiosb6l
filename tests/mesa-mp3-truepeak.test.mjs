import test from 'node:test';
import assert from 'node:assert/strict';
import {enforceMp3TruePeak} from '../cloudflare/stems/client/mp3-truepeak.mjs';
const stream=()=>new Blob([Uint8Array.of(255,251)],{type:'audio/mpeg'});
const snapshot=()=>({rate:48000,length:32,master:[new Float32Array(32).fill(.8),new Float32Array(32).fill(-.8)]});
function testSetup(peaks,options={}){
 const snap=snapshot(),seen={encode:[],decode:[],measure:[]};
 const encode=async (master,o)=>{assert.equal(master,snap);seen.encode.push(o);return stream();};
 const decode=async (file,o)=>{seen.decode.push([file,o]);const n=seen.encode.at(-1).range[1]-seen.encode.at(-1).range[0];return {rate:o.rate,channels:[new Float32Array(n),new Float32Array(n)]};};
 const measure=async (stereo,rate,o)=>{seen.measure.push([stereo,rate,o]);return peaks[seen.measure.length-1]??peaks.at(-1);};
 return {seen,snap,go:overrides=>enforceMp3TruePeak({snapshot:snap,encode,decode,measure,...options,...overrides})};
}
test('passes valid encoded bytes unchanged and samples measurement at exact rate and trim span',async()=>{
 const {seen,snap,go}=testSetup([.7]);const original=snap.master.map(v=>v.slice());
 const out=await go({range:[4,28]});
 assert.equal(out.attempts,1);assert.equal(out.gain,1);assert.equal(out.blob,seen.decode[0][0]);
 assert.equal(seen.measure[0][0][0].length,24);assert.equal(seen.measure[0][1],48000);
 assert.deepEqual(snap.master,original);
});
test('retries with a uniform lower gain and only returns validated last bytes',async()=>{
 const {go,seen}=testSetup([.98,.86,.776]);
 const out=await go();assert.equal(out.attempts,3);
 assert.equal(seen.encode[0].gain,1);assert.ok(seen.encode[2].gain<seen.encode[1].gain);
 assert.equal(out.gain,seen.encode[2].gain);assert.equal(out.blob,seen.decode[2][0]);
 assert.ok(out.truePeakDbtp<-2.1);
});
test('exactly −2 dBTP is above the measurement-margin threshold and retries',async()=>{
 const {go}=testSetup([10**(-2/20),.77]);assert.equal((await go()).attempts,2);
});
test('fails closed after 3 attempts if the final codec peak stays over the threshold',async()=>{
 const {go,seen}=testSetup([1.1]);
 await assert.rejects(go(),/WAV export remains available/);assert.equal(seen.encode.length,3);
});
test('rejects altered duration, wrong rate, mono, NaN and invalid blob',async()=>{
 const {go}=testSetup([.1]);
 for(const decoded of [{rate:48000,channels:[new Float32Array(31),new Float32Array(31)]},
                       {rate:44100,channels:[new Float32Array(32),new Float32Array(32)]},
                       {rate:48000,channels:[new Float32Array(32)]}]){
  await assert.rejects(go({decode:async()=>decoded}),/verified/);
 }
 await assert.rejects(go({measure:async()=>NaN}),/measurement failed/);
 await assert.rejects(go({encode:async()=>new Blob(['not mp3'],{type:'audio/wav'})}),/valid MP3/);
});
test('silence remains and cancellation never emits a file',async()=>{
 const {go}=testSetup([0]),a=new AbortController();
 assert.equal((await go()).truePeakDbtp,-Infinity);
 await assert.rejects(go({signal:a.signal,measure:async()=>{a.abort();return .7;}}),{name:'AbortError'});
});
