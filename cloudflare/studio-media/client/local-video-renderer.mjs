// Local-only browser renderer. No network, accounts, browser picker, or DOM
// publication. On-screen playback and chart DSP are independent concerns.
const formats=[
 ['video/mp4;codecs=avc1.42001E,mp4a.40.2','mp4'],
 ['video/webm;codecs=vp9,opus','webm'],
 ['video/webm;codecs=vp8,opus','webm']
];

export function localVideoFormat(Recorder=globalThis.MediaRecorder){
 if(typeof Recorder!=='function'||typeof Recorder.isTypeSupported!=='function')return null;
 const choice=formats.find(([type])=>Recorder.isTypeSupported(type));
 return choice?{mimeType:choice[0],extension:choice[1]}:null;
}

export async function renderLocalRxVideo({
 canvas,audioBuffer,draw,signal,fps=30,beforeRecording,
 AudioContextClass=globalThis.AudioContext||globalThis.webkitAudioContext,
 Recorder=globalThis.MediaRecorder,Stream=globalThis.MediaStream,
 requestFrame=globalThis.requestAnimationFrame?.bind(globalThis),
 cancelFrame=globalThis.cancelAnimationFrame?.bind(globalThis),
 visibilityDocument=globalThis.document
}={}){
 const format=localVideoFormat(Recorder);
 if(!format||typeof AudioContextClass!=='function'||typeof Stream!=='function'||
    typeof canvas?.captureStream!=='function'||!requestFrame||!cancelFrame)
  throw new Error('local_video_unsupported');
 if(!canvas.width||!canvas.height||typeof draw!=='function'||!Number.isFinite(audioBuffer?.duration)||
    audioBuffer.duration<=0||!Number.isInteger(fps)||fps<1||fps>60)
  throw new TypeError('invalid_local_audio_or_canvas');
 const abortReason=()=>new DOMException('Local video export aborted','AbortError');
 if(signal?.aborted)throw abortReason();
 if(visibilityDocument?.hidden)throw new Error('local_video_tab_hidden');

 let context,source,sourceStarted=false,recorder,frame,frameStream,audioDestination;
 let detachListeners=()=>{};
 try{
  context=new AudioContextClass();
  await new Promise((resolve,reject)=>{
   function unlisten(){
    signal?.removeEventListener('abort',abort);
   }
   function abort(){unlisten();reject(abortReason());}
   const settle=fn=>value=>{unlisten();fn(value);};
   signal?.addEventListener('abort',abort,{once:true});
   context.resume().then(settle(resolve),settle(reject));
   if(signal?.aborted)abort();
  });
  await beforeRecording?.();
  if(signal?.aborted)throw abortReason();
  draw(0,canvas);
  frameStream=canvas.captureStream(fps);
  audioDestination=context.createMediaStreamDestination();
  source=context.createBufferSource();
  source.buffer=audioBuffer;
  source.connect(audioDestination);
  const pictures=frameStream.getVideoTracks(),sound=audioDestination.stream.getAudioTracks();
  if(pictures.length!==1||sound.length!==1)throw new Error('missing_local_recording_tracks');
  recorder=new Recorder(new Stream([...pictures,...sound]),{mimeType:format.mimeType});
  const chunks=[];
  let ended=false,settled=false,startTime=0;
  return await new Promise((resolve,reject)=>{
   const fail=error=>{if(settled)return;settled=true;reject(error);};
   const abort=()=>fail(abortReason());
   signal?.addEventListener('abort',abort,{once:true});
   const visibilityChanged=()=>{if(visibilityDocument?.hidden)fail(new Error('local_video_tab_hidden'));};
   const trackEnded=()=>fail(new Error('local_recording_track_ended'));
   visibilityDocument?.addEventListener('visibilitychange',visibilityChanged);
   for(const track of [...pictures,...sound])track.addEventListener?.('ended',trackEnded);
   detachListeners=()=>{
    signal?.removeEventListener('abort',abort);
    visibilityDocument?.removeEventListener('visibilitychange',visibilityChanged);
    for(const track of [...pictures,...sound])track.removeEventListener?.('ended',trackEnded);
   };
   recorder.ondataavailable=event=>{
    if(event.data?.size>0)chunks.push(event.data);
   };
   recorder.onerror=event=>fail(event.error||new Error('local_video_recording_failed'));
   recorder.onstop=()=>{
    if(settled)return;
    if(!ended||chunks.length===0){fail(new Error('local_video_incomplete'));return;}
    const mimeType=recorder.mimeType||format.mimeType;
    if(mimeType.split(';')[0]!==format.mimeType.split(';')[0]){
     fail(new Error('local_video_container_mismatch'));
     return;
    }
    settled=true;
    resolve(new Blob(chunks,{type:mimeType}));
   };
   const update=()=>{
    frame=undefined;
    if(settled||ended)return;
    try{
     if(context.state!=='running')throw new Error('local_audio_context_interrupted');
     draw(Math.min(audioBuffer.duration,Math.max(0,context.currentTime-startTime)),canvas);
     frame=requestFrame(update);
    }catch(error){fail(error);}
   };
   source.onended=()=>{
    if(settled)return;
    try{
     draw(audioBuffer.duration,canvas);
     ended=true;
     recorder.stop();
    }catch(error){fail(error);}
   };
   try{
    if(signal?.aborted){abort();return;}
    if(visibilityDocument?.hidden){visibilityChanged();return;}
    recorder.start(250);
    startTime=context.currentTime;
    source.start(startTime);
    sourceStarted=true;
    frame=requestFrame(update);
   }catch(error){fail(error);}
  });
 }finally{
  detachListeners();
  if(frame!==undefined)cancelFrame(frame);
  if(recorder){
   recorder.ondataavailable=null; recorder.onerror=null; recorder.onstop=null;
   if(recorder.state!=='inactive')try{recorder.stop();}catch{}
  }
  if(source){
   source.onended=null;
   if(sourceStarted)try{source.stop();}catch{}
   try{source.disconnect();}catch{}
  }
  for(const stream of [frameStream,audioDestination?.stream])
   for(const track of stream?.getTracks()||[])try{track.stop();}catch{}
  if(context&&context.state!=='closed')try{await context.close();}catch{}
 }
}
