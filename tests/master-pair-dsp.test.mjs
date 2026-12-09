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

test('punchy near-ceiling input gains loudness without scaling down the entire track',()=>{
 const l=Float32Array.from({length:144000},(_,i)=>{
  const t=i/48000,p=((i+4000)%19000)/48000;
  return .98*Math.exp(-p*74)*Math.sin(2*Math.PI*62*t)+.18*Math.sin(2*Math.PI*1100*t)+.08*Math.sin(2*Math.PI*1800*t);
 });
 const r=l.map((x,i)=>.85*x+.025*Math.sin(i/15)),original=l.slice();
 const {master,impact}=renderMasterPair([l,r]);
 assert.deepEqual(l,original);
 assert.ok(master.info.sourceTruePeakDbtp>-1.6);
 assert.ok(master.info.loudnessChangeDb>.9,JSON.stringify(master.info));
 assert.ok(impact.info.loudnessChangeDb>master.info.loudnessChangeDb+.7,JSON.stringify(impact.info));
 for(const x of [master,impact]){
  const real=20*Math.log10(globalThis.B6LTruePeakExport.measure(x.channels));
  assert.ok(real<=-1.5);
  assert.ok(Math.abs(real-x.info.truePeakDbtp)<.001);
  assert.equal(x.channels[0].length,l.length);
 }
});

test('speaker-friendly punch is on the attacks, not a steady bass hum',()=>{
 const l=Float32Array.from({length:144000},(_,i)=>{
  const t=i/48000,p=((i+4000)%24000)/48000;
  return .018*Math.sin(2*Math.PI*115*t)+.18*Math.exp(-p*56)*Math.sin(2*Math.PI*115*t)
       +.18*Math.exp(-p*55)*Math.sin(2*Math.PI*49*t)+.055*Math.sin(2*Math.PI*970*t);
 });
 const {master,impact}=renderMasterPair([l,l]);
 const level=impact.info.outputLevel-master.info.outputLevel;
 function tone(c,a,b){
  let x=0,y=0;
  for(let i=a;i<b;i++){const w=2*Math.PI*115*i/48000;x+=c[i]*Math.cos(w);y+=c[i]*Math.sin(w);}
  return Math.hypot(x,y);
 }
 const kick=20*Math.log10(tone(impact.channels[0],20500,22600)/tone(master.channels[0],20500,22600))-level;
 const bed=20*Math.log10(tone(impact.channels[0],29000,37000)/tone(master.channels[0],29000,37000))-level;
 assert.ok(impact.info.punchGain>0);
 assert.ok(kick>bed+.25,{kick,bed});
 assert.ok(impact.info.subPeakDbFS<=-5.15);
});
