// Copies the console output as native-rate, interleaved PCM24 without an audio codec.
const CHUNK_FRAMES=4096;
class LabelPcmCapture extends AudioWorkletProcessor {
 constructor({processorOptions:{channels}}){
  super();
  this.channels=channels===2?2:1;
  this.frameLimit=Math.floor(sampleRate*360);
  this.frames=0;
  this.used=0;
  this.capturing=false;
  this.chunk=new Uint8Array(CHUNK_FRAMES*this.channels*3);
  this.port.onmessage=({data})=>{
   if(data==='start')this.capturing=true;
   if(data==='stop'){
    this.capturing=false;
    this.flush();
    this.port.postMessage({done:true,frames:this.frames});
   }
  };
 }
 flush(){
  if(!this.used)return;
  const bytes=this.used===this.chunk.length?this.chunk:this.chunk.slice(0,this.used);
  this.port.postMessage({pcm:bytes.buffer},[bytes.buffer]);
  this.chunk=new Uint8Array(CHUNK_FRAMES*this.channels*3);
  this.used=0;
 }
 process(inputs){
  const source=inputs[0];
  if(!this.capturing||!source?.length)return true;
  const end=Math.min(source[0].length,this.frameLimit-this.frames);
  for(let i=0;i<end;i++){
   for(let c=0;c<this.channels;c++){
    const s=source[c]?.[i]??0;
    const value=Math.round(Math.max(-1,Math.min(1,s))*(s<0?8388608:8388607));
    this.chunk[this.used++]=value;
    this.chunk[this.used++]=value>>8;
    this.chunk[this.used++]=value>>16;
   }
   if(this.used===this.chunk.length)this.flush();
  }
  this.frames+=end;
  return true; // Output remains silent; never monitor the microphone to speakers.
 }
}
registerProcessor('label-pcm-capture',LabelPcmCapture);
