import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceLevels} from '../cloudflare/studio-media/client/label-followup.mjs';
import {kWeighting,momentaryLufs,spectrumBands,stereoSpectrumMax} from '../cloudflare/studio-media/client/label-meter-dsp.mjs';
const source=readFileSync(new URL('../cloudflare/studio-media/client/label-pilot.mjs',import.meta.url),'utf8');
const read=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
const measure=new Function('results','sourceLevels','momentaryLufs','spectrumBands','stereoSpectrumMax',`
 return (l,r,role,mono)=>{
 const zero=new Float32Array(l.length), peaks=[l,r].map(t=>t.some(x=>x!==0)?200:0);
 const analyser=(buf,i)=>({getFloatTimeDomainData(out){out.set(buf);},getByteFrequencyData(out){out.fill(0);out[21]=peaks[i];}});
 const s={lastPaint:0,frequencyBands:spectrumBands(512),frequencyBins:[new Uint8Array(512),new Uint8Array(512)],
  stream:{getAudioTracks(){return [{readyState:'live',muted:false}];}},
  rawChannels:(mono?[l]:[l,r]).map(analyser),channelBuffer:zero.slice(),role,inputChannels:mono?1:2,
  values:{left:zero.slice(),right:zero.slice(),levels:[0,0],spectrum:new Uint8Array(48),peak:0,maxPeak:0,history:[]},peaks:[0,0],
  channels:[analyser(l,0),analyser(r,1)]};
 const active=s,expanded=null,canvases=[],panel={querySelectorAll:()=>[]};
 const requestAnimationFrame=()=>0, performance={now:()=>100};
 const signal=(state,label)=>{results.signal=[state,label];};
 const showSources=x=>{results.source=x;};
 ${read('const db=v=>','function showSources(')}
 loop(s);
 const paths=[];
 const draw={fillRect(){},beginPath(){paths.push([]);},moveTo(x,y){paths.at(-1).push(y);},lineTo(x,y){paths.at(-1).push(y);},stroke(){}};
 const canvas={getBoundingClientRect:()=>({width:nWidth,height:64}),getContext:()=>draw};
 const nWidth=512;
 ${read('const colors=','const db=v=>')}
 paint(canvas,'wave',s.values);
 return {...s.values, wave:paths.slice(1),displayedDb:s.values.levels.map(db)};
 };
`);
const rms=.1,A=rms*Math.sqrt(2),n=1024,rate=48000;
const tone=Float32Array.from({length:n},(_,i)=>A*Math.sin(i*Math.PI/24));
const silence=new Float32Array(n);
const out={};const meter=measure(out,sourceLevels,momentaryLufs,spectrumBands,stereoSpectrumMax);
const near=(x,y,t)=>assert.ok(Math.abs(x-y)<=t,`${x} not within ${t} of ${y}`);
test('silence, known RMS, stereo localization, interchannel correlation and mono routing labels',()=>{
 let v=meter(silence,silence,'mix',false);
 assert.deepEqual(v.displayedDb,[-72,-72]);assert.equal(v.corr,null);assert.equal(v.balance,null);assert.ok(v.spectrum.every(x=>x===0));
 v=meter(tone,tone,'mix',false);
 for(const d of v.displayedDb)near(d,-20,.05);near(v.peak,A,.0001);near(v.corr,1,1e-10);
 v=meter(tone,silence,'split',false);
 assert.equal(v.balance,-1);assert.equal(v.corr,null);near(out.source.voice,rms,.001);assert.equal(out.source.instrument,0);
 v=meter(silence,tone,'split',false);
 assert.equal(v.balance,1);assert.equal(v.corr,null);assert.equal(out.source.voice,0);near(out.source.instrument,rms,.001);
 v=meter(tone,tone.map(x=>-x),'mix',false);
 near(v.corr,-1,1e-10);assert.ok(v.spectrum.some(x=>x===200));assert.equal(v.wave.length,2);assert.ok(v.wave[0].some(y=>y!==16));assert.ok(v.wave[1].some(y=>y!==48));for(const d of v.displayedDb)near(d,-20,.05);
 v=meter(tone,tone,'mix',true);
 assert.equal(out.signal[1],' · mono duplicado em L/R');assert.equal(out.source.instrument,null);assert.equal(out.source.voice,null);
 assert.match(source,/if\(values\.mono\).*Entrada mono/);
 assert.match(source,/else l\.connect\(merge,0,1\)/);
});
test('weighted momentary 1 kHz levels are sane; deliberate recorded-mono duplication +3 dB',()=>{
 const samples=Math.round(rate*.4);
 let t=Float64Array.from({length:rate},(_,i)=>A*Math.sin(i*Math.PI/24));
 for(const [b,a] of kWeighting(rate)){
  const x=t,y=new Float64Array(x.length);
  for(let i=0;i<y.length;i++)y[i]=b[0]*x[i]+b[1]*(x[i-1]??0)+b[2]*(x[i-2]??0)-a[1]*(y[i-1]??0)-a[2]*(y[i-2]??0);
  t=y;
 }
 const one=momentaryLufs([t],samples),two=momentaryLufs([t,t],samples);
 console.log('1 kHz −20 dBFS RMS: one channel',one,'LUFS, two channels',two,'LUFS');
 near(one,-20,.05);near(two-one,10*Math.log10(2),1e-8);
 assert.equal(momentaryLufs([new Float64Array(samples)],samples),-120);
});
test('all non-DC bins map to exactly one bar, including low and high edge frequencies',()=>{
 const bands=spectrumBands(512),byBin=bands.flatMap(([l,r])=>Array.from({length:r-l},(_,i)=>l+i));
 assert.deepEqual(byBin,Array.from({length:511},(_,i)=>i+1));
 const l=new Uint8Array(512),r=l.slice(),out=new Uint8Array(48);
 l[1]=100;r[511]=230;l[21]=150;
 assert.equal(stereoSpectrumMax(bands,l,r,out),out);
 assert.equal(out[0],100);assert.equal(out.at(-1),230);assert.ok(out.includes(150));
});
