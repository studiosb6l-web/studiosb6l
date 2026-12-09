import test from 'node:test';
import assert from 'node:assert/strict';
import '../cloudflare/stems/client/true-peak.js';
const {measure,gainFor}=globalThis.B6LTruePeakExport;
const db=x=>20*Math.log10(x);
const rate=48000;
function tone(frequency,phase=Math.PI/4,length=rate){
 return Float32Array.from({length},(_,i)=>.95*Math.min(1,i/1024,(length-1-i)/1024)*Math.sin(2*Math.PI*frequency*i/rate+phase));
}
const inverse=x=>x.map(v=>-v);
test('12 kHz stereo antiphase sample peak differs; reconstruction and attenuation follow known sine levels',()=>{
 const l=tone(12000),r=inverse(l);
 const sample=db(Math.max(...l));
 const peak=measure([l,r]), measured=db(peak);
 assert.ok(measured>sample+2.9);
 assert.ok(Math.abs(measured-db(.95))<.12);
 const g=gainFor(peak);
 const adjusted=db(measure([l.map(v=>v*g),r.map(v=>v*g)]));
 assert.ok(adjusted< -2.09&&adjusted> -2.11,adjusted);
});
test('near-band-edge 20/21 kHz and representative midband read known sine levels',()=>{
 for(const frequency of [1000,20000,21000]){
  const pcm=tone(frequency,.371);
  const measured=db(measure([pcm]));
  assert.ok(Math.abs(measured-db(.95))<.25);
 }
});
test('quiet gain remains unchanged and input validation fails closed',()=>{
 assert.equal(measure([new Float32Array(400)]),0);
 assert.equal(gainFor(0),1);
 assert.equal(gainFor(.5),1);
 assert.throws(()=>measure([new Float32Array(5),new Float32Array(7)]));
 assert.throws(()=>measure([[0,NaN]]));
 assert.throws(()=>gainFor(Infinity));
});
