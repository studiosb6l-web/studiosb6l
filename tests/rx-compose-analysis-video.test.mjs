import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeAnalysisVideoFrame,RAIO_X_VIDEO_CHARTS} from '../cloudflare/raio-x-export/compose-analysis-video.mjs';
function fixture(){
 const calls=[];
 const ctx=Object.fromEntries(['save','restore','scale','fillRect','fillText','translate','beginPath','rect','clip'].map(k=>[k,(...params)=>calls.push([k,...params])]));
 const frames=[];
 const charts=RAIO_X_VIDEO_CHARTS.map(id=>({id,label:id,draw:x=>frames.push([id,x.time,x.duration])}));
 return {calls,frames,charts,canvas:{width:1280,height:720,getContext:()=>ctx}};
}
test('all eleven charts render in the approved order at exactly the same track time',()=>{
 const f=fixture(),draw=composeAnalysisVideoFrame({charts:f.charts.reverse(),duration:67.5});
 for(const t of [0,32.1,67.5,70]){
  draw(t,f.canvas);
  assert.deepEqual(f.frames.splice(0),RAIO_X_VIDEO_CHARTS.map(id=>[id,Math.min(t,67.5),67.5]));
 }
 const positions=f.calls.filter(x=>x[0]==='translate').slice(0,11);
 assert.equal(positions.length,11);
 assert.equal(new Set(positions.slice(-3).map(x=>x[2])).size,1);
 assert.equal(new Set(positions.slice(-3).map(x=>x[1])).size,3);
});
test('a missing or duplicated chart blocks the full analysis rather than exporting a misleading video',()=>{
 const f=fixture();
 assert.throws(()=>composeAnalysisVideoFrame({charts:f.charts.slice(0,10),duration:4}),/invalid_full_analysis/);
 f.charts[10]=f.charts[0];
 assert.throws(()=>composeAnalysisVideoFrame({charts:f.charts,duration:4}),/missing_analysis_chart/);
});
