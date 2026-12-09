import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSom2030} from '../cloudflare/stems/client/som2030-dsp.mjs';
function sample(hit){return Float32Array.from({length:96000},(_,i)=>
 .06*Math.sin(2*Math.PI*45*i/48000)+(hit&&i>=24000&&i<30000?.13*Math.sin(2*Math.PI*105*i/48000):0));}
test('Som 2030 preserves PCM, duration and mono symmetry; does not boost a steady low tone',()=>{
 const x=sample(false),original=x.slice(),y=renderSom2030([x,x]);
 assert.deepEqual(x,original);
 assert.equal(y.channels[0].length,x.length);
 assert.deepEqual(y.channels[0],y.channels[1]);
 assert.equal(y.info.lowGain,0);
 assert.equal(y.unchanged,true);
});
test('a short kick can receive a controlled boost; the true-peak ceiling still applies',()=>{
 const x=sample(true),y=renderSom2030([x,x]);
 assert(y.info.lowGain>.10);
 assert(y.info.truePeakDbtp<=-2.2);
 assert(y.info.subPeakDbFS<=-5.15);
 assert.equal(y.channels[0].length,x.length);
});
test('silent samples remain silent',()=>{
 const y=renderSom2030([new Float32Array(960)]);
 assert(y.unchanged);
 assert.equal(y.info.truePeakDbtp,-Infinity);
});
