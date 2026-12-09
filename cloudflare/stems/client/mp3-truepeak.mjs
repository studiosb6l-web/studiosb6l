const CEILING_DBTP=-2.0;
const MEASUREMENT_MARGIN_DB=.1;
const RETRY_MARGIN_DB=.05;
const amplitude=db=>10**(db/20);
const ceiling=amplitude(CEILING_DBTP-MEASUREMENT_MARGIN_DB);
const retryGuard=amplitude(-RETRY_MARGIN_DB);
const rates=new Set([44100,48000]);
const abort=signal=>signal?.throwIfAborted();
function checkFrames(media,rate,frames){
 const tracks=media?.channels;
 if(media?.rate!==rate||!Array.isArray(tracks)||tracks.length!==2||
    tracks.some(ch=>!(ch instanceof Float32Array)||ch.length!==frames)){
  throw Error('MP3 true peak could not be verified at the approved stereo duration and sample rate.');
 }
 return tracks;
}
export async function decodeMp3AtRate(blob,{rate,signal}={}){
 abort(signal);
 if(!rates.has(rate)||typeof OfflineAudioContext!=='function')throw Error('Local MP3 decoding is unavailable.');
 // decodeAudioData renders at its context's sampling rate. Use the already
 // validated encoder rate so that no implicit rate conversion can alter peaks.
 const context=new OfflineAudioContext(2,1,rate);
 const buffer=await context.decodeAudioData(await blob.arrayBuffer());
 abort(signal);
 return {rate:buffer.sampleRate,channels:Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch))};
}
export async function enforceMp3TruePeak({snapshot,range=[0,snapshot?.length],signal,
 encode,decode=decodeMp3AtRate,measure,maxAttempts=3}={}){
 abort(signal);
 if(!rates.has(snapshot?.rate)||!Number.isSafeInteger(snapshot?.length)||!Array.isArray(range)||
    range.length!==2||range.some(x=>!Number.isSafeInteger(x))||range[0]<0||range[1]<=range[0]||
    range[1]>snapshot.length||typeof encode!=='function'||typeof decode!=='function'||
    typeof measure!=='function'||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>3){
  throw Error('Local MP3 true-peak verification is unavailable.');
 }
 const rate=snapshot.rate,frames=range[1]-range[0];
 let gain=1;
 for(let attempts=1;attempts<=maxAttempts;attempts++){
  abort(signal);
  const blob=await encode(snapshot,{range,signal,gain});
  abort(signal);
  if(!(blob instanceof Blob)||blob.type!=='audio/mpeg'||!blob.size)throw Error('The local encoder did not produce a valid MP3.');
  // The meter sees the final compressed-and-decoded bytes, not pre-encode PCM.
  // Keep the decoded whole-track buffer scoped to this pass so a retry does not
  // retain one full decode while producing or measuring another.
  const peak=await (async()=>{
   const stereo=checkFrames(await decode(blob,{rate,signal}),rate,frames);
   abort(signal);
   return measure(stereo,rate,{signal});
  })();
  abort(signal);
  if(!Number.isFinite(peak)||peak<0)throw Error('The local MP3 true-peak measurement failed.');
  if(peak<=ceiling)return {blob, truePeakDbtp:peak===0?-Infinity:20*Math.log10(peak),gain,attempts};
  gain*=Math.min(1,(ceiling/peak)*retryGuard);
  if(!Number.isFinite(gain)||gain<=0)break;
 }
 // Deliberately do not release an unchecked file or allow it into a ZIP.
 // This error only concerns the MP3 branch; the approved WAV is unchanged.
 throw Error('The MP3 could not meet −2.0 dBTP after local re-encoding. WAV export remains available.');
}
