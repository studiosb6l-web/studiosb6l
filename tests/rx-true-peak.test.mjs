import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
const renderer = file('assets/rx-true-peak.js','utf8');
const local = file('assets/rx-local-true-peak.js','utf8');
const studio = file('assets/rx-studio.js','utf8');

function canvas() {
 const calls = [];
 const context = new Proxy({},{
  get: (_,key)=> (...args)=>calls.push([key,...args]),
  set: (_,key,value)=>{calls.push([key,value]);return true;}
 });
 return {calls,getBoundingClientRect:()=>({width:280,height:130}),getContext:()=>context};
}

async function render(raw, at) {
 const cards = Array.from({length:3},canvas);
 const readings = cards.map(()=>({style:{}}));
 const pane = {dataset:{rxStudio:'/assets/test-rx-studio.json'},
   querySelectorAll: selector=>selector==='canvas'?cards:readings,querySelector:()=>({})};
 let update,draw;
 const ctx={URL,atob,location:{origin:'https://example.test'},window:{addEventListener(){}},
  document:{querySelector:()=>pane,getElementById:()=>({dataset:{},addEventListener:(_,handler)=>{update=handler;}})},
  fetch:async()=>({ok:true,json:async()=>raw}),requestAnimationFrame:cb=>{draw=cb;return 1;}};
 runInNewContext(renderer,ctx);
 runInNewContext(studio,ctx);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(pane.dataset.studioReady,'true');
 update({detail:at});
 draw();
 return {cards,readings};
}

test('scale expands the warning band, displays +9, and clips the marker at the axis only',()=>{
 const ctx={};
 runInNewContext(renderer,ctx);
 const meter=ctx.B6LTruePeak;
 const values=[-1,-.5,0,.5,1,3,6,9];
 const marks=values.map(meter.position);
 assert.ok(marks.every((mark,index)=>index===0||mark>marks[index-1]));
 assert.ok(meter.position(0)-meter.position(-1)>meter.position(-18)-meter.position(-19));
 assert.equal(meter.position(9),1);
 assert.equal(meter.position(11),1);
});

test('both frame formats preserve LUFS and stereo and the maximum survives a drop in peak',async()=>{
 const v1=[],v2=[];
 for(let i=0;i<15;i++){
  const metrics=[i<14?255:224,43,123,128,168];
  v1.push(237,236,...metrics);
  const extended=Buffer.alloc(4);
  extended.writeUInt16LE(i===4?7125:i===2?6900:5925);
  extended.writeUInt16LE(5900,2);
  v2.push(...extended,...metrics);
 }
 const data=(version,bytes)=>({version,fps:5,duration:3,frames:Buffer.from(bytes).toString('base64')});
 const old=await render(data(1,v1),2.9);
 const fresh=await render(data(2,v2),2.9);
 for(const i of [1,2]){
  assert.deepEqual(old.cards[i].calls,fresh.cards[i].calls);
  assert.equal(old.readings[i].textContent,fresh.readings[i].textContent);
 }
 assert.match(fresh.readings[0].textContent,/Atual · E -0,75/);
 assert.match(fresh.readings[0].textContent,/Máx. até aqui · E \+11,25.*Acima da escala/);
});

test('local PCM preserves decoded peaks above +9 and estimates inter-sample peaks',()=>{
 const ctx={document:{querySelectorAll:()=>[]}};
 runInNewContext(local,ctx);
 const rate=48000;
 const over=Float32Array.from({length:rate/5},(_,i)=>3*Math.sin(2*Math.PI*1000*i/rate));
 const inter=Float32Array.from({length:rate/5},(_,i)=>Math.sin(Math.PI/2*i+Math.PI/4));
 const [above, reconstructed]=ctx.B6LLocalTruePeak.measure([over,inter],rate,.1);
 assert.ok(above>9&&above<10);
 assert.ok(reconstructed>-1);
 assert.equal(ctx.B6LLocalTruePeak.measure([new Float32Array(20)],rate,0)[0],-60);
});

test('catalogue and the gated MP3 and Label surfaces share the meter',()=>{
 for(const page of ['raio-x/estudio/index.html','label/index.html','obras/romeo-e-julieta/index.html']){
  assert.match(file(page,'utf8'),/\/assets\/rx-true-peak\.js\?v=(?:peak-meter-9|studio-l10n-1)/);
 }
 assert.match(file('raio-x/estudio/index.html','utf8'),/data-peak-file[^>]*disabled/);
});
