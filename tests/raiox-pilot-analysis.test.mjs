import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysePcm,audioFormat,chartRenderers} from '../cloudflare/private-media-pilot/public/raiox-dsp.mjs';
import {composeAnalysisVideoFrame,RAIO_X_VIDEO_CHARTS} from '../cloudflare/private-media-pilot/public/raiox-compose.mjs';

const sr=48000;
const sine=(hz,amp)=>Float32Array.from({length:sr},(_,i)=>amp*Math.sin(i*2*Math.PI*hz/sr));
const buffer=(...channels)=>({sampleRate:sr,numberOfChannels:channels.length,duration:1,getChannelData:i=>channels[i]});

test('Raio-X decodes signals into eleven independently rendered charts and the 400ms loudness window is real',async()=>{
 const audio=await analysePcm(buffer(sine(1000,.25)));
 assert.equal(audio.frames.length,10);
 assert.equal(audio.frames[2].lufs,null);
 assert.ok(Math.abs(audio.frames[9].lufs-(-15.053))<.25,audio.frames[9].lufs);
 assert.ok(Math.abs(audio.frames[9].level[0]-(-15.052))<.04,audio.frames[9].level[0]);
 assert.ok(Math.abs(audio.frames[9].peak[0]-(-12.0412))<.04,audio.frames[9].peak[0]);
 assert.deepEqual(chartRenderers(audio).map(c=>c.id),RAIO_X_VIDEO_CHARTS);
 assert.equal(typeof composeAnalysisVideoFrame({charts:chartRenderers(audio),duration:1}),'function');
});

test('actual anti-phase is side-heavy and format validation rejects extension mismatches',async()=>{
 const l=sine(440,.2);
 const stereo=await analysePcm(buffer(l,Float32Array.from(l,x=>-x)));
 assert.ok(stereo.frames.every(f=>f.corr<-.999&&f.side>.999&&f.balance===0));
 const good=Uint8Array.of(82,73,70,70,0,0,0,0,87,65,86,69).buffer;
 assert.equal(audioFormat(good,'test.wav'),'WAV');
 assert.equal(audioFormat(good,'test.mp3'),null);
 assert.equal(audioFormat(Uint8Array.of(73,68,51).buffer,'test.MP3'),'MP3');
});
