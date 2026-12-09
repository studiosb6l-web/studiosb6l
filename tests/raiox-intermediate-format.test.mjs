import test from 'node:test';
import assert from 'node:assert/strict';
import {isMp3AnalysisInput} from '../cloudflare/studio-media/client/raiox-dsp.mjs';

test('MP3-only analysis requires consecutive Layer III frame headers, even with ID3 present',()=>{
 const frameLength=417,frames=new Uint8Array(frameLength*2);
 frames.set([0xff,0xfb,0x90,0],0);
 frames.set([0xff,0xfb,0x90,0],frameLength);
 assert.equal(isMp3AnalysisInput(frames.buffer),true);
 assert.equal(isMp3AnalysisInput(frames.slice(0,frameLength).buffer),false);
 const tagged=new Uint8Array(frames.length+18);
 tagged.set([73,68,51,3,0,0,0,0,0,8]);tagged.set(frames,18);
 assert.equal(isMp3AnalysisInput(tagged.buffer),true);
 tagged.set([82,73,70,70],18);
 assert.equal(isMp3AnalysisInput(tagged.buffer),false);
 tagged[9]=255;
 assert.equal(isMp3AnalysisInput(tagged.buffer),false);
});
