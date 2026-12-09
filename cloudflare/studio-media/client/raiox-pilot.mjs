import {analysePcm,audioFormat,chartRenderers} from './raiox-dsp.mjs';
import {composeAnalysisVideoFrame} from './raiox-compose.mjs';
import {localVideoFormat,renderLocalRxVideo} from './local-video-renderer.mjs';

const $=id=>document.getElementById(id);
const choose=$('rx-choose'),fileInput=$('rx-file'),player=$('rx-playback'),exportButton=$('rx-export'),details=$('rx-details');
const ready=$('rx-download-ready'),job=$('rx-video-job'),progress=$('rx-video-progress'),eta=$('rx-video-eta'),cancel=$('rx-video-cancel');
let exporting=false;
const status=$('rx-status'),quota=$('rx-quota'),position=$('rx-position'),signalState=$('rx-signal'),fileInfo=$('rx-file-info');
const genre=$('rx-track-genre'), canvases=[...document.querySelectorAll('#work-analysis canvas')];
const peakReading=document.querySelector('[data-peak-reading]');
const duration=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const somHost=$('rx-som2030'), somGraphs=$('rx-som2030-graphs');
let somOwner=false,somEnabled=false,somPanel=null,somLoading=null;
let somGraphJob=null,somAnalysis=null,somPosition=0,somZoomClose=null;
function clearSomGraphs(){
 somGraphJob?.abort();somGraphJob=null;
 somZoomClose?.();somZoomClose=null;somAnalysis=null;somPosition=0;
 somGraphs.hidden=true;somGraphs.replaceChildren();
}
function drawSomGraphs(seconds=somPosition){
 somPosition=seconds;
 if(!somAnalysis||somGraphs.hidden)return;
 const time=Math.max(0,Math.min(seconds,somAnalysis.analysis.buffer.duration));
 const ratio=Math.min(2,window.devicePixelRatio||1);
 for(const [i,canvas] of somAnalysis.canvases.entries()){
  const b=canvas.getBoundingClientRect();
  if(!b.width||!b.height)continue;
  const w=Math.round(b.width*ratio),h=Math.round(b.height*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');if(!ctx)continue;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  somAnalysis.charts[i].draw({ctx,width:b.width,height:b.height,time});
 }
 const f=somAnalysis.analysis.frames[Math.min(somAnalysis.analysis.frames.length-1,Math.floor(time*10))];
 if(!f)return;
 const format=values=>values.map((n,i)=>(i?'D':'E')+' '+(n<=-119?'≤ −120':fmtNum.format(n))).join(' · ');
 somAnalysis.readout.textContent='Atual: '+format(f.peak)+' dBTP\nMáx. observado: '+format(f.max)+' dBTP';
}
async function matchSomGraphs({channels,sampleRate}){
 clearSomGraphs();
 const expected=selected;
 if(!expected||!allowed||!somEnabled||!channels?.length)return;
 const ctl=new AbortController();somGraphJob=ctl;
 const copy=$('work-analysis').cloneNode(true);
 copy.removeAttribute('id');copy.removeAttribute('aria-labelledby');
 for(const el of copy.querySelectorAll('[id],[aria-labelledby]')){el.removeAttribute('id');el.removeAttribute('aria-labelledby');}
 copy.setAttribute('aria-label','Análise da versão Som 2030');
 copy.querySelector('h2').textContent='Mesa de Estúdio · Som 2030';
 const signal=copy.querySelector('.analysis-live');signal.setAttribute('role','status');signal.textContent='A calcular gráficos…';
 somGraphs.replaceChildren(copy);somGraphs.hidden=false;
 somZoomClose=globalThis.B6LRaioZoomMount?.(copy)??null;
 try{
  const analysis=await analysePcm({
   sampleRate,duration:channels[0].length/sampleRate,
   numberOfChannels:channels.length,getChannelData:i=>channels[i],
  },{signal:ctl.signal,onProgress:f=>{if(!ctl.signal.aborted)signal.textContent='A calcular gráficos… '+Math.round(100*f)+'%';}});
  if(ctl.signal.aborted||expected!==selected||!allowed||!somEnabled)return;
  somAnalysis={analysis,charts:chartRenderers(analysis),canvases:[...copy.querySelectorAll('canvas')],readout:copy.querySelector('[data-peak-reading]')};
  signal.textContent='Análise real da versão Som 2030';
  drawSomGraphs();
 }catch{if(!ctl.signal.aborted)signal.textContent='Análise não disponível neste navegador.';}
 finally{if(somGraphJob===ctl)somGraphJob=null;}
}
if(globalThis.ResizeObserver)new ResizeObserver(()=>drawSomGraphs()).observe(somGraphs);
else window.addEventListener('resize',()=>drawSomGraphs(),{passive:true});
player.addEventListener('play',()=>somPanel?.pause?.());

let busy=false, allowed=false, remaining=0, selected=null, source=null, animation=0, controller=null,lastPaint=-Infinity;
const updateControls=()=>{
 choose.disabled=busy||!allowed||remaining===0;
 details.disabled=!selected||busy;
 exportButton.disabled=!selected||busy||!allowed||(!selected.video&&!localVideoFormat());
};
async function allowance(operation){
 const response=await fetch('./acesso',{method:operation?'POST':'GET',headers:operation?{'X-Studio-Operation':operation}:undefined,credentials:'same-origin',cache:'no-store'});
 const data=await response.json();
 if([401,403].includes(response.status)){clearVideoLink();allowed=false;somOwner=somEnabled=false;somPanel?.clear();clearSomGraphs();somHost.hidden=true;remaining=0;quota.textContent='A sessão expirou ou deixou de ter acesso.';updateControls();}
 if(data.reason==='quota_exhausted'){remaining=0;quota.textContent='0 de 10 utilizações disponíveis';updateControls();}
 if(response.ok&&data.ok===true){
  allowed=true;somOwner=data.unlimited===true;somEnabled=data.som2030===true;
  remaining=somOwner?null:data.remaining;
  if(!somEnabled){somPanel?.clear();clearSomGraphs();somHost.hidden=true;}
  quota.textContent=somOwner?'Administrador · sem limite':`${remaining} de 10 utilizações disponíveis`;
  updateControls();
 }
 if(!response.ok||!data.ok)throw new Error(data.reason==='quota_exhausted'?
  'Já foram usadas as 10 utilizações deste mês.':
  [401,403].includes(response.status)?'A sessão terminou ou perdeu acesso. Volta a entrar na tua conta.':
  response.status>=500?'Não foi possível registar a utilização. A faixa fica no dispositivo; tenta novamente.':
  'O servidor recusou o pedido de exportação. Nenhum ficheiro foi enviado.');
 return data;
}
const fileSummary=()=>{
 if(!selected)return;
 const {audio:{buffer},format,name}=selected;
 const option=genre.selectedOptions[0];
 fileInfo.textContent=`${name} · ${format} · ${duration(buffer.duration)} · ${buffer.numberOfChannels===1?'Mono':'Estéreo'}${option?.value?' · Género: '+option.textContent:''}`;
};
async function verifySom(owner=false){
 try{
  const permission=await allowance();
  return permission.som2030===true&&(!owner||permission.unlimited===true);
 }catch{return false;}
}
async function presentSom(expected){
 if(!somEnabled||!allowed||!expected)return;
 try{
  somLoading??=import('./som2030-panel.mjs').finally(()=>{somLoading=null;});
  const api=await somLoading;
  if(selected!==expected||!allowed||!somEnabled)return;
  const {buffer}=expected.audio;
  somPanel??=api.mountSom2030(somHost,{
   lang:'pt',canExport:()=>allowed&&somEnabled&&somOwner,
   authorizeExport:()=>verifySom(true),onStart:()=>verifySom(),
   beforePlayback:async()=>{if(!await verifySom())return false;player.pause();return true;},
   onRendered:matchSomGraphs,onClear:clearSomGraphs,onPosition:drawSomGraphs,
  });
  somPanel.setSource({
   channels:Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i)),
   sampleRate:buffer.sampleRate,title:expected.name,
  });
  somHost.hidden=false;
 }catch{if(selected===expected)status.textContent='A análise original está pronta. O Som 2030 está temporariamente indisponível.';}
}
const fmtNum=new Intl.NumberFormat('pt-PT',{maximumFractionDigits:2});
function draw(){
 const t=selected?Math.max(0,Math.min(player.currentTime||0,selected.audio.buffer.duration)):0;
 position.textContent=duration(t)+' / '+duration(selected?.audio.buffer.duration||0);
 for(let i=0;i<canvases.length;i++){
  const canvas=canvases[i], box=canvas.getBoundingClientRect();
  if(box.width===0||box.height===0)continue;
  const ratio=Math.min(2,window.devicePixelRatio||1),width=Math.round(box.width*ratio),height=Math.round(box.height*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d');if(!ctx)continue;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  if(selected){selected.charts[i].draw({ctx,width:box.width,height:box.height,time:t});continue;}
  ctx.fillStyle='#0d1622';ctx.fillRect(0,0,box.width,box.height);
  ctx.strokeStyle='#354c65';ctx.lineWidth=.55;
  ctx.beginPath();
  for(let j=1;j<6;j++){ctx.moveTo(6,box.height*j/6);ctx.lineTo(box.width-6,box.height*j/6);}
  for(let j=1;j<6;j++){ctx.moveTo(box.width*j/6,6);ctx.lineTo(box.width*j/6,box.height-6);}
  ctx.stroke();
 }
 if(selected && peakReading){
  const {frames,mono}=selected.audio;const i=Math.min(frames.length-1,Math.floor(t*10));const f=frames[i];
  const format=a=>a.slice(0,mono?1:2).map((n,j)=>(mono?'M':j?'D':'E')+' '+(n<=-119?'≤ −120':fmtNum.format(n))).join(' · ');
  peakReading.textContent='Atual: '+format(f.peak)+' dBTP\nMáx. observado: '+format(f.max)+' dBTP';
 }else if(peakReading)peakReading.textContent='Sem sinal';
}
function follow(now){
 cancelAnimationFrame(animation);
 if(typeof now!=='number'||now-lastPaint>=45){draw();lastPaint=performance.now();}
 if(!player.paused&&!player.ended)animation=requestAnimationFrame(follow);
}
for (const event of ['play','pause','timeupdate','seeked','ended'])player.addEventListener(event,follow);
if(globalThis.ResizeObserver)new ResizeObserver(draw).observe($('work-analysis'));
else window.addEventListener('resize',draw,{passive:true});
function clearSource(){
 somPanel?.clear();clearSomGraphs();somHost.hidden=true;clearVideoLink();
 player.pause();player.removeAttribute('src');player.load();player.hidden=true;
 if(source)URL.revokeObjectURL(source);source=null;selected=null;fileInfo.hidden=true;
}
let videoUrl;
function clearVideoLink(){
 ready.hidden=true;ready.removeAttribute('href');
 if(videoUrl)URL.revokeObjectURL(videoUrl);
 videoUrl=null;
}
function showVideoLink(blob){
 clearVideoLink();
 videoUrl=URL.createObjectURL(blob);
 ready.href=videoUrl;
 ready.download='STUDIOSB6L-Raio-X.'+(blob.type.startsWith('video/mp4')?'mp4':'webm');
 ready.hidden=false;
}
choose.addEventListener('click',()=>fileInput.click());
details.addEventListener('click',()=>{fileInfo.hidden=!fileInfo.hidden;details.setAttribute('aria-expanded',String(!fileInfo.hidden));});
genre.addEventListener('change',fileSummary);
fileInput.addEventListener('change',async()=>{
 const file=fileInput.files[0];fileInput.value='';
 if(!file||busy)return;
 busy=true;updateControls();clearSource();draw();signalState.textContent='Sem sinal';
 controller=new AbortController();
 try{
  if(!file.size||file.size>20_000_000)throw new Error('Escolhe um MP3 ou WAV até 20 MB.');
  await allowance();if(remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');
  const bytes=await file.arrayBuffer(),format=audioFormat(bytes,file.name);
  if(!format)throw new Error('O ficheiro não é um MP3 ou WAV válido.');
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Offline)throw new Error('Este navegador não permite analisar áudio local.');
  let buffer;try {buffer=await new Offline(1,1,48000).decodeAudioData(bytes);} catch{throw new Error('Não consegui descodificar este áudio. Experimenta outro MP3 ou WAV.');}
  const audio=await analysePcm(buffer,{signal:controller.signal,onProgress:f=>{status.textContent='A analisar no dispositivo… '+Math.round(f*100)+'%';}});
  await allowance();
  if(remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');
  selected={audio,charts:chartRenderers(audio),operation:crypto.randomUUID(),format,name:file.name,video:null};
  source=URL.createObjectURL(file);player.src=source;player.hidden=false;
  fileSummary();signalState.textContent='Análise local pronta';
  status.textContent=localVideoFormat()?'Carrega em ▶ para acompanhar os 11 gráficos.':'Análise pronta. Este navegador não permite descarregar vídeo.';
  draw();void presentSom(selected);
 }catch(error){status.textContent=error.message||'Não foi possível analisar o ficheiro.';}
 finally{busy=false;controller=null;updateControls();}
});
exportButton.addEventListener('click',async()=>{
 if(!selected||busy)return;
 busy=true;updateControls();player.pause();
 controller=new AbortController();
 const {audio,charts,operation}=selected;
 exporting=true;player.inert=true;
 const secs=Math.ceil(audio.buffer.duration);
 let lastSecond=-1;
 const setProgress=(time)=>{
  const left=Math.max(0,Math.ceil(audio.buffer.duration-time));
  if(left===lastSecond)return;lastSecond=left;
  progress.value=Math.min(100,Math.floor(time/audio.buffer.duration*100));
  eta.textContent=left?'Faltam cerca de '+duration(left)+' · '+progress.value+'%':'A finalizar o ficheiro…';
 };
 try{
  if(!selected.video){
   if(remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');
   const mobile=matchMedia('(pointer: coarse)').matches;
   const canvas=document.createElement('canvas');canvas.width=mobile?960:1280;canvas.height=mobile?540:720;
   const compositor=composeAnalysisVideoFrame({charts,duration:audio.buffer.duration});
   job.hidden=false;cancel.disabled=false;setProgress(0);
   status.textContent='A exportação demora aproximadamente o tempo da faixa: '+duration(secs)+'. Mantém esta página aberta.';
   selected.video=await renderLocalRxVideo({canvas,audioBuffer:audio.buffer,fps:mobile?18:24,beforeRecording:async()=>{await allowance();if(remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');},draw:(time,target)=>{compositor(time,target);setProgress(time);},signal:controller.signal});
  }
  cancel.disabled=true;
  if(controller.signal.aborted)throw new DOMException('Cancelado','AbortError');
  await allowance(operation);
  showVideoLink(selected.video);
  ready.click();
  status.textContent='Descarga pedida automaticamente. Se não arrancar, toca em «Guardar vídeo no dispositivo».';
 }catch(error){
  if(!allowed&&selected)selected.video=null;
  status.textContent=error.name==='AbortError'?'Exportação cancelada. Nenhuma utilização foi debitada pela preparação cancelada.':error.message==='local_video_tab_hidden'?
   'O vídeo foi interrompido. Mantém este separador aberto e tenta outra vez.':
   error.message?.startsWith('local_')?'Não foi possível exportar vídeo neste navegador.':error.message||'Não foi possível descarregar.';
 }finally{exporting=false;player.inert=false;job.hidden=true;busy=false;controller=null;updateControls();draw();}
});
cancel.onclick=()=>controller?.abort();
for(const link of document.querySelectorAll('.rx-own-nav a')) link.addEventListener('click',event=>{
 if(!exporting)return;event.preventDefault();status.textContent='O vídeo está a ser preparado. Espera pelo fim ou toca em «Cancelar exportação» antes de sair.';
});
window.addEventListener('pagehide',event=>{
 if(event.persisted){controller?.abort();return;}
 controller?.abort();somPanel?.destroy();clearVideoLink();cancelAnimationFrame(animation);if(source)URL.revokeObjectURL(source);
});
draw();allowance().then(()=>{
 status.textContent=(somOwner||remaining>0)?'Escolhe um MP3 ou WAV. O áudio e o vídeo ficam no teu dispositivo.':'Já foram usadas as 10 utilizações deste mês.';
}).catch(error=>{status.textContent=error.message;});
