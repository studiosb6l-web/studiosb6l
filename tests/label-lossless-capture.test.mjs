import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../cloudflare/studio-media/client/label-pcm-worklet.mjs',import.meta.url),'utf8');

function capture(channels,rate=48000){
 const messages=[];
 let Processor;
 const AudioWorkletProcessor=class {
  constructor(){this.port={postMessage:msg=>messages.push(msg)};}
 };
 runInNewContext(source,{AudioWorkletProcessor,sampleRate:rate,registerProcessor(_,x){Processor=x;}});
 return {messages,processor:new Processor({processorOptions:{channels}})};
}
function readPcm24(buffer){
 const bytes=new Uint8Array(buffer);
 const samples=[];
 for(let i=0;i<bytes.length;i+=3)samples.push((bytes[i]|bytes[i+1]<<8|bytes[i+2]<<16)<<8>>8);
 return samples;
}
test('LABEL PCM captures exactly the requested frames with discrete stereo channels',()=>{
 const {messages,processor}=capture(2);
 const frame=[[new Float32Array([0,.5,1.2]),new Float32Array([-1,-.5,-1.2])]];
 processor.process(frame);
 processor.port.onmessage({data:'start'});
 processor.process(frame);
 processor.port.onmessage({data:'stop'});
 processor.process(frame);
 assert.equal(messages.length,2);
 assert.deepEqual(readPcm24(messages[0].pcm),[0,-8388608,4194304,-4194304,8388607,-8388608]);
 assert.equal(messages[1].done,true);
 assert.equal(messages[1].frames,3);
});
test('LABEL preserves mono and emits bounded chunks followed by the remaining frames',()=>{
 const {messages,processor}=capture(1);
 processor.port.onmessage({data:'start'});
 for(let i=0;i<33;i++)processor.process([[new Float32Array(128).fill(.25),new Float32Array(128).fill(-.25)]]);
 processor.port.onmessage({data:'stop'});
 assert.equal(messages.length,3);
 assert.equal(messages[0].pcm.byteLength,4096*3);
 assert.equal(messages[1].pcm.byteLength,128*3);
 assert.equal(messages[2].frames,4224);
 assert.ok([...readPcm24(messages[0].pcm),...readPcm24(messages[1].pcm)].every(s=>s===2097152));
});
