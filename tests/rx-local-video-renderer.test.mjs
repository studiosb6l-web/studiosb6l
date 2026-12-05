import test from 'node:test';
import assert from 'node:assert/strict';
import {localVideoFormat,renderLocalRxVideo} from '../cloudflare/raio-x-export/local-video-renderer.mjs';

function fixture(){
 const stopped=[],drawn=[],cancelled=[];
 let recorder,context;
 const track=kind=>({kind,stop:()=>stopped.push(kind)});
 const stream=kind=>({
  tracks:[track(kind)],getTracks(){return this.tracks;},
  getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio');},
  getVideoTracks(){return this.tracks.filter(t=>t.kind==='video');}
 });
 const audioBuffer={duration:3};
 const source={
  connect(destination){this.destination=destination;},
  disconnect(){this.disconnected=true;},
  start(time){this.startTime=time;},
  stop(){this.stopped=true;}
 };
 class Context{
  constructor(){context=this;this.currentTime=4;this.state='suspended';}
  async resume(){this.state='running';}
  createMediaStreamDestination(){return {stream:stream('audio')};}
  createBufferSource(){return source;}
  async close(){this.state='closed';}
 }
 class Recorder{
  static isTypeSupported(type){return type==='video/webm;codecs=vp8,opus';}
  constructor(media,{mimeType}){recorder=this;this.tracks=media.tracks;this.mimeType=mimeType;this.state='inactive';}
  start(){this.state='recording';}
  stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['mock encoder output'])});this.onstop?.();}
 }
 let frame;
 const input={
  canvas:{width:320,height:180,captureStream:()=>stream('video')},
  audioBuffer,draw:time=>drawn.push(time),AudioContextClass:Context,Recorder,
  Stream:class{constructor(tracks){this.tracks=tracks;}},
  requestFrame:callback=>{frame=callback;return 0;},
  cancelFrame:id=>cancelled.push(id)
 };
 const begin=async()=>{
  for(let i=0;i<5&&!recorder;i++)await Promise.resolve();
  assert.ok(recorder,'recorder started');
 };
 return {input,begin,source,drawn,stopped,cancelled,get recorder(){return recorder;},get context(){return context;},frame:()=>frame()};
}

test('negotiates an explicit audio+video codec and rejects unavailable media capabilities early',async()=>{
 const f=fixture();
 assert.deepEqual(localVideoFormat(f.input.Recorder),{mimeType:'video/webm;codecs=vp8,opus',extension:'webm'});
 assert.equal(localVideoFormat(class {}),null);
 await assert.rejects(renderLocalRxVideo({...f.input,canvas:{}}),/local_video_unsupported/);
 assert.equal(f.context,undefined);
});
test('records both local tracks, uses source clock, waits for end and closes every component',async()=>{
 const f=fixture();
 const work=renderLocalRxVideo(f.input);
 await f.begin();
 assert.deepEqual(f.recorder.tracks.map(track=>track.kind),['video','audio']);
 assert.equal(f.source.buffer,f.input.audioBuffer);
 assert.equal(f.source.startTime,4);
 f.context.currentTime=5.5;
 f.frame();
 assert.deepEqual(f.drawn,[0,1.5]);
 f.source.onended();
 const video=await work;
 assert.ok(video instanceof Blob && video.size>0);
 assert.equal(video.type,'video/webm;codecs=vp8,opus');
 assert.deepEqual(f.drawn,[0,1.5,3]);
 assert.deepEqual(f.stopped,['video','audio']);
 assert.deepEqual(f.cancelled,[0]);
 assert.equal(f.context.state,'closed');
 assert.equal(f.source.disconnected,true);
});
test('abort disables recorder callbacks and releases capture and audio',async()=>{
 const f=fixture(), aborter=new AbortController();
 const work=renderLocalRxVideo({...f.input,signal:aborter.signal});
 await f.begin();
 aborter.abort();
 await assert.rejects(work,{name:'AbortError'});
 assert.equal(f.recorder.ondataavailable,null);
 assert.equal(f.recorder.state,'inactive');
 assert.equal(f.source.stopped,true);
 assert.deepEqual(f.stopped,['video','audio']);
 assert.equal(f.context.state,'closed');
});
test('premature recorder stop and chart draw errors fail instead of returning a truncated video',async()=>{
 const broken=fixture(), work=renderLocalRxVideo(broken.input);
 await broken.begin();
 broken.recorder.stop();
 await assert.rejects(work,/local_video_incomplete/);
 assert.deepEqual(broken.stopped,['video','audio']);

 const f=fixture();
 const failed=renderLocalRxVideo({...f.input,draw:time=>{if(time>0)throw new Error('chart failure');}});
 await f.begin();
 f.context.currentTime=5;
 f.frame();
 await assert.rejects(failed,/chart failure/);
 assert.deepEqual(f.stopped,['video','audio']);
 assert.equal(f.context.state,'closed');
});
test('a backgrounded tab cannot produce a video with a frozen chart',async()=>{
 const f=fixture();
 const visibilityDocument=Object.assign(new EventTarget(),{hidden:false});
 const work=renderLocalRxVideo({...f.input,visibilityDocument});
 await f.begin();
 visibilityDocument.hidden=true;
 visibilityDocument.dispatchEvent(new Event('visibilitychange'));
 await assert.rejects(work,/local_video_tab_hidden/);
 assert.deepEqual(f.stopped,['video','audio']);
 assert.equal(f.context.state,'closed');
});
