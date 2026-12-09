import test from 'node:test';
import assert from 'node:assert/strict';
import {analysePcm,chartRenderers} from '../cloudflare/studio-media/client/raiox-dsp.mjs';
const sr=48000;
const source=(left,right)=>({sampleRate:sr,duration:1,numberOfChannels:right?2:1,getChannelData:i=>i?right:left});
const tone=(freq,amp=.5)=>Float32Array.from({length:sr},(_,i)=>amp*Math.sin(i*2*Math.PI*freq/sr));
const silence=new Float32Array(sr);
const peakBin=f=>f.spec.indexOf(Math.max(...f.spec));
const dominant=f=>60*2**(peakBin(f)*7.5/47);
const frame=async (l,r)=>(await analysePcm(source(l,r))).frames[5];
const near=(x,v,t)=>assert.ok(Math.abs(x-v)<=t,`${x} expected ${v} +/- ${t}`);
test('spectral energy remains in true stereo antiphase',async()=>{
 const x=tone(1000),rev=Float32Array.from(x,n=>-n);
 const [normal,opposite]=await Promise.all([frame(x,x),frame(x,rev)]);
 assert.equal(opposite.corr,-1);assert.equal(normal.corr,1);
 near(dominant(opposite),1000,70);assert.ok(Math.max(...opposite.spec)>0.01);
 opposite.spec.forEach((v,i)=>near(v,normal.spec[i],1e-12));
 near(opposite.level[0],-9.0309,.001);near(opposite.peak[1],-6.0206,.001);
});
test('mono is preserved, channels have equal weight, and silence stays silent',async()=>{
 const x=tone(1000);
 const [mono,L,R,s]=await Promise.all([frame(x),frame(x,silence),frame(silence,x),frame(silence,silence)]);
 assert.equal(L.balance,-1);assert.equal(R.balance,1);assert.equal(Math.max(...s.spec),0);
 L.spec.forEach((v,i)=>{near(v,R.spec[i],1e-12);near(v,mono.spec[i]/2,1e-12);});
});
test('different tones on left and right remain visible and render at the playback position',async()=>{
 const x=tone(1000),y=tone(4000);
 const [a,L,R]=await Promise.all([analysePcm(source(x,y)),frame(x,silence),frame(silence,y)]);
 a.frames[5].spec.forEach((v,i)=>near(v,L.spec[i]+R.spec[i],1e-12));
 const bands=chartRenderers(a);assert.equal(bands.length,11);
 assert.ok(bands.some(x=>x.id==='spectrogram'));
 const rect=[];const ctx={fillRect:(...a)=>rect.push(a)};
 bands.find(x=>x.id==='spectrum').draw({ctx,width:480,height:100,time:.5});
 assert.equal(rect.length,50);
 assert.ok(rect.slice(2).some(([,y,,h])=>y<95&&h>5));
});
