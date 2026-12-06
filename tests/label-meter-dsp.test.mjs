import test from 'node:test';
import assert from 'node:assert/strict';
import {kWeighting,momentaryLufs} from '../cloudflare/private-media-pilot/public/label-meter-dsp.mjs';

test('48 kHz BS.1770 K weighting and stereo momentary energy',()=>{
 const actual=kWeighting(48000).flat(2);
 const expected=[1.53512485958697,-2.69169618940638,1.19839281085285,1,-1.69065929318241,.73248077421585,1,-2,1,1,-1.99004745483398,.99007225036621];
 for(const [i,value] of actual.entries())assert.ok(Math.abs(value-expected[i])<1e-10);
 const sample=Float32Array.of(0,0,.25,.25);
 assert.equal(momentaryLufs([sample,sample],2),-.691+10*Math.log10(.125));
 assert.equal(momentaryLufs([Float32Array.of(0,0)],2),-120);
 assert.equal(momentaryLufs([sample],5),null);
});
