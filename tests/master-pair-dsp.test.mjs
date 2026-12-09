import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderMasterPair} from '../cloudflare/stems/client/master-pair-dsp.mjs';
const n=96000;
const tone=(hz,amp)=>Float32Array.from({length:n},(_,i)=>amp*Math.sin(2*Math.PI*hz*i/48000));
test('silence and barely audible backgrounds are not boosted',()=>{
 for(const source of [[tone(50,0),tone(50,0)],[tone(50,.0001),tone(50,.00015)]]){
  const {master,impact}=renderMasterPair(source);
  for(const result of [master,impact]){
   assert.deepEqual(result.channels,source);
   assert.notEqual(result.channels[0].buffer,source[0].buffer);
   assert.equal(result.info.loudnessLimited,false);
  }
 }
});
test('already-hot source is protected without mutating original',()=>{
 const l=tone(1800,.95),r=l.map(x=>x*.75),original=l.slice();
 const {master,impact}=renderMasterPair([l,r]);
 for(const result of [master,impact]){
  const measured=20*Math.log10(globalThis.B6LTruePeakExport.measure(result.channels));
  assert.ok(measured<=-1.5);
  assert.ok(Math.abs(measured-result.info.truePeakDbtp)<.001);
  assert.ok(result.info.loudnessLimited);
 }
 assert.deepEqual(l,original);
});
test('dynamic material keeps frame alignment and gets two distinct masters',()=>{
 const l=Float32Array.from({length:n},(_,i)=>{
  const t=i/48000,p=((i+4000)%24000)/24000;
  return (.03+.4*Math.exp(-p*28))*Math.sin(2*Math.PI*49*t)+.02*Math.sin(2*Math.PI*1100*t)+.02*Math.sin(2*Math.PI*2700*t);
 });
 const r=l.map((x,i)=>x*.75+.03*Math.sin(i/15));
 const original=[l.slice(),r.slice()],progress=[];
 const {master,impact}=renderMasterPair([l,r],{progress:v=>progress.push(v)});
 assert.deepEqual([l,r],original);
 assert.ok(master.info.loudnessChangeDb>1);
 assert.ok(impact.info.loudnessChangeDb>master.info.loudnessChangeDb+.5);
 assert.equal(impact.info.intensity,3);
 for(const x of [master,impact]){
  assert.equal(x.channels.length,2);
  assert.ok(x.channels.every(v=>v.length===n));
  assert.ok(x.info.truePeakDbtp<=-1.5);
  assert.ok(x.waveform.length>0);
 }
 const ratio=10**(master.info.gainDb/20);
 assert.ok(master.channels[0].some((x,i)=>Math.abs(x-l[i]*ratio)>.001));
 assert.ok(impact.channels[0].some((x,i)=>Math.abs(x-master.channels[0][i])>.001));
 assert.equal(progress.at(-1),1);
 assert.ok(progress.every((x,i)=>i===0||x>=progress[i-1]));
});
