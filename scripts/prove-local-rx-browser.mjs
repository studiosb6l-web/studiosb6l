// Optional draft-only media proof. Uses runner-provided ChromeDriver and ffmpeg;
// no installs, site requests, credentials, DRM or customer files.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const temp=await mkdtemp(join(tmpdir(),'b6l-local-rx-'));
const endpoint='http://127.0.0.1:9515';
const driver=spawn('chromedriver',['--port=9515'],{stdio:'ignore'});
let driverError;
driver.on('error',error=>{driverError=error;});
let session;
async function request(path,method='GET',body){
 const response=await fetch(endpoint+path,{
  method,signal:AbortSignal.timeout(20000),headers:{'content-type':'application/json'},
  ...(body===undefined?{}:{body:JSON.stringify(body)})
 });
 const result=await response.json();
 if(!response.ok)throw new Error(JSON.stringify(result.value));
 return result.value;
}

try{
 for(let i=0;;i++){
  if(driverError)throw driverError;
  if(driver.exitCode!==null)throw new Error('ChromeDriver stopped');
  try{await request('/status');break;}
  catch(error){if(i>=60)throw error;await delay(100);}
 }
 const created=await request('/session','POST',{capabilities:{alwaysMatch:{
  browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--no-sandbox',
   '--disable-background-timer-throttling','--autoplay-policy=no-user-gesture-required']}
 }}});
 session='/session/'+created.sessionId;
 await request(session+'/url','POST',{url:'data:text/html,%3Ccanvas%20width%3D320%20height%3D180%3E%3C%2Fcanvas%3E'});
 const tone=join(temp,'tone.mp3');
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:sample_rate=44100:duration=2',
  '-c:a','libmp3lame','-q:a','5',tone]);
 const module=await readFile(new URL('../cloudflare/raio-x-export/local-video-renderer.mjs',import.meta.url));
 const result=await request(session+'/execute/async','POST',{script:`
 const [moduleBase64,mp3Base64,done]=arguments;
 (async()=>{
  const {renderLocalRxVideo}=await import('data:text/javascript;base64,'+moduleBase64);
  const context=new AudioContext();
  let decoded;
  try{decoded=await context.decodeAudioData(Uint8Array.from(atob(mp3Base64),c=>c.charCodeAt(0)).buffer);}
  finally{await context.close();}
  const canvas=document.querySelector('canvas'),p=canvas.getContext('2d');
  let ticks=0;
  const render=await renderLocalRxVideo({canvas,audioBuffer:decoded,draw(t){
   ticks++;p.fillStyle='#13233b';p.fillRect(0,0,320,180);
   p.fillStyle='#f0bd60';p.fillRect(6+100*t,50,32,90);
  }});
  const data=new Uint8Array(await render.arrayBuffer());
  let binary='';
  for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));
  return {bytes:btoa(binary),mime:render.type,ticks,duration:decoded.duration};
 })().then(done,error=>done({error:String(error),stack:error.stack}));
 `,args:[module.toString('base64'),(await readFile(tone)).toString('base64')]});
 assert.ok(!result.error,JSON.stringify(result));
 assert.ok(result.ticks>=20,'Charts should advance repeatedly during two seconds of audio');
 assert.ok(Math.abs(result.duration-2)<0.05,'Synthetic MP3 was decoded for its full duration');
 assert.match(result.mime,/^video\/(mp4|webm)(;|$)/);
 const clip=join(temp,result.mime.startsWith('video/mp4')?'result.mp4':'result.webm');
 await writeFile(clip,Buffer.from(result.bytes,'base64'));
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_packets','-show_entries',
  'stream=index,codec_type,codec_name,width,height:packet=stream_index,pts_time,duration_time','-of','json',clip],{encoding:'utf8'}));
 assert.deepEqual(probe.streams.map(s=>s.codec_type).sort(),['audio','video']);
 const ends={};
 for(const stream of probe.streams){
  const pts=probe.packets.filter(p=>p.stream_index===stream.index).map(p=>Number(p.pts_time)+(Number(p.duration_time)||0)).filter(Number.isFinite);
  assert.ok(pts.length>12,stream.codec_type+' must contain timed packets');
  ends[stream.codec_type]=Math.max(...pts);
  assert.ok(Math.abs(ends[stream.codec_type]-result.duration)<0.25,JSON.stringify(ends));
 }
 assert.ok(Math.abs(ends.audio-ends.video)<0.20,JSON.stringify(ends));
 execFileSync('ffmpeg',['-hide_banner','-v','error','-xerror','-i',clip,'-map','0:v:0','-map','0:a:0','-f','null','-']);
 console.log(JSON.stringify({mime:result.mime,sourceSeconds:result.duration,frameDraws:result.ticks,
  encoders:probe.streams.map(s=>s.codec_name),packetEnds:ends,decodedBothTracks:true}));
}finally{
 if(session)await request(session,'DELETE').catch(()=>{});
 driver.kill();
 await rm(temp,{recursive:true,force:true});
}
