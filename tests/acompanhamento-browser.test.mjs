import test from 'node:test';
import assert from 'node:assert/strict';
import {findEvents} from '../cloudflare/stems/client/acompanhamento-analyze.mjs';
import {metadata,wavHeader,makeOutput} from '../cloudflare/stems/client/acompanhamento-export.mjs';
const gen=(mode,d=15)=>Float32Array.from({length:4000*d},(_,i)=>{
 const t=i/4000,p=t%.6;
 const env=mode==='no-beat'?1:Math.min(1,p/.042)*Math.min(1,Math.max(0,(.53-p)/.06));
 const signal=mode==='no-chord'?.22*Math.sin(2*Math.PI*130.8128*t):[130.8128,164.8138,195.9977].reduce((a,f)=>a+.125*Math.sin(2*Math.PI*f*t),0);
 return env*signal;
});
test('requires pulse and stable tonal chord',()=>{
 const found=findEvents(gen('triad'));assert.ok(found.length>=3,JSON.stringify(found));assert.ok(found.every(x=>x.pc===0&&x.chord==='major'&&x.bpm>85&&x.bpm<115));
 assert.equal(findEvents(gen('no-chord')).length,0);assert.equal(findEvents(gen('no-beat')).length,0);
});
test('confirmed new-version ISRC and X5344241F WAV metadata',async()=>{
 assert.throws(()=>metadata('Faixa','QT9BX2615221',false));
 assert.throws(()=>metadata('Faixa','US-QT9BX2615221',true));
 const m=metadata('Piano & Film','QT-9BX-26-15221',true);
 const head=wavHeader(40,m),h=Buffer.from(head);
 assert.match(h.toString(),/<dc:identifier>ISRC:QT9BX2615221<\/dc:identifier>/);assert.match(h.toString(),/BANDA 6 LATINOS/);assert.match(h.toString(),/STUDIOS B6L/);assert.doesNotMatch(h.toString(),/ICMT|Suno/);
 const out=makeOutput('wav',40,m);out.push(new Float32Array(40),new Float32Array(40));assert.equal((await out.finish().arrayBuffer()).byteLength,head.length+240);
});

import {createPreflight,normalizeBaseIsrc} from '../cloudflare/stems/client/acompanhamento-quality.mjs';
test('preflight spots clipping, phase opposition, clipping-free overlays, and audio outside intended cues',()=>{
 const t=Float32Array.from({length:57600},(_,i)=>.2*Math.sin(i*.05));
 const b={numberOfChannels:2,getChannelData:()=>t};
 const e=[{at:0,d:1.2}];let q=createPreflight(b,1,e);
 assert.throws(()=>q.push(0,t,t.map(x=>-x)),/Fase/);
 const clips=t.map(()=>1);q=createPreflight(b,1,e);q.push(0,clips,clips);assert.throws(()=>q.finish(),/Clipping/);
 const layer=t.map((x,i)=>x+.004*Math.sin(i*.113));
 q=createPreflight(b,1,e);q.push(0,layer,layer);assert.ok(q.finish().relativeChangeDb<0);
 q=createPreflight(b,1,[{at:0,d:.07}]);q.push(0,layer,layer);assert.throws(()=>q.finish(),/fora das camadas/);
 assert.equal(normalizeBaseIsrc('QT-9BX-26-15221'),'QT9BX2615221');
});
