import {analysePcm,audioFormat,isMp3AnalysisInput,chartRenderers} from './raiox-dsp.mjs';
import {composeAnalysisVideoFrame} from './raiox-compose.mjs';
import {localVideoFormat,renderLocalRxVideo} from './local-video-renderer.mjs';

const $=id=>document.getElementById(id);
const choose=$('rx-choose'),fileInput=$('rx-file'),player=$('rx-playback'),exportButton=$('rx-export'),details=$('rx-details');
const somExportButton=$('rx-som2030-video');
const USER_FILE_MAX=20_000_000;
const ready=$('rx-download-ready'),job=$('rx-video-job'),progress=$('rx-video-progress'),eta=$('rx-video-eta'),cancel=$('rx-video-cancel');
let exporting=false, exportingSom=false, videoVariant=null;
const status=$('rx-status'),quota=$('rx-quota'),position=$('rx-position'),signalState=$('rx-signal'),fileInfo=$('rx-file-info');
const genre=$('rx-track-genre'), canvases=[...document.querySelectorAll('#work-analysis canvas')];
const peakReading=document.querySelector('[data-peak-reading]');
const duration=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const somHost=$('rx-som2030'), somGraphs=$('rx-som2030-graphs');
let somPanelOwner=null,somOwner=false,somEnabled=false,somPanel=null,somLoading=null;
let somGraphJob=null,somAnalysis=null,somPosition=0,somZoomClose=null;
function clearSomGraphs(){
 somGraphJob?.abort();somGraphJob=null;
 somZoomClose?.();somZoomClose=null;somAnalysis=null;somPosition=0;
 somGraphs.hidden=true;somGraphs.replaceChildren();
 if(exportingSom)controller?.abort();
 if(videoVariant==='som2030')clearVideoLink();
 updateControls();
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
async function matchSomGraphs({channels,sampleRate,exportReady}){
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
  somAnalysis={analysis,charts:chartRenderers(analysis),canvases:[...copy.querySelectorAll('canvas')],readout:copy.querySelector('[data-peak-reading]'),exportReady:exportReady===true,video:null};
  updateControls();
  signal.textContent='Análise real da versão Som 2030';
  drawSomGraphs();
 }catch{if(!ctl.signal.aborted)signal.textContent='Análise não disponível neste navegador.';}
 finally{if(somGraphJob===ctl)somGraphJob=null;}
}
if(globalThis.ResizeObserver)new ResizeObserver(()=>drawSomGraphs()).observe(somGraphs);
else window.addEventListener('resize',()=>drawSomGraphs(),{passive:true});
player.addEventListener('play',()=>somPanel?.pause?.());

let busy=false, allowed=false, remaining=0, selected=null, source=null, animation=0, controller=null,lastPaint=-Infinity;
const loadBox=$('rx-file-load'),loadProgress=$('rx-file-progress'),fileName=$('rx-selected-name'),quickPlay=$('rx-quick-play');
const updateControls=()=>{
 fileInput.disabled=busy||!allowed||remaining===0;
 choose.setAttribute('aria-disabled',String(fileInput.disabled));
 quickPlay.hidden=!selected||!allowed;
 quickPlay.disabled=busy;
 details.disabled=!selected||busy;
 exportButton.disabled=!selected||busy||!allowed||(!selected.video&&!localVideoFormat());
 somExportButton.hidden=!(allowed&&somEnabled&&somOwner&&somAnalysis?.exportReady);
 somExportButton.disabled=somExportButton.hidden||busy||(!somAnalysis?.video&&!localVideoFormat());
};
let mp3Only=false;
async function allowance(operation,{format,receipt=false}={}){
 const headers=operation?{'X-Studio-Operation':operation,...(format?{'X-Studio-Format':format}:{})}:undefined;
 const response=await fetch('./acesso',{method:operation&&!receipt?'POST':'GET',headers,credentials:'same-origin',cache:'no-store'});
 const data=await response.json();
 if([401,403].includes(response.status)){clearVideoLink();allowed=false;somOwner=somEnabled=false;somPanel?.clear();clearSomGraphs();somHost.hidden=true;remaining=0;quota.textContent='A sessão expirou ou deixou de ter acesso.';updateControls();}
 if(data.reason==='quota_exhausted'){remaining=0;quota.textContent=mp3Only?'0 de 10 análises MP3 disponíveis':'0 de 10 utilizações disponíveis';updateControls();}
 if(response.ok&&data.ok===true){
  allowed=true;somOwner=data.unlimited===true;somEnabled=data.som2030===true;mp3Only=data.mp3Only===true;
  remaining=somOwner?null:data.remaining;
  if(!somEnabled){somPanel?.clear();clearSomGraphs();somHost.hidden=true;}
  const pickerLabel=mp3Only?'Escolher MP3':'Escolher MP3 ou WAV';
  choose.querySelector('span').textContent=pickerLabel;
  fileInput.setAttribute('aria-label',pickerLabel);
  fileInput.accept=mp3Only?'.mp3,audio/mpeg':'.mp3,.wav,audio/mpeg,audio/wav,audio/x-wav,audio/wave';
  quota.textContent=somOwner?'Administrador · sem limite':mp3Only?`Intermédio · ${remaining} de 10 análises MP3 disponíveis · vídeo incluído`:`${remaining} de 10 utilizações disponíveis`;
  updateControls();
 }
 if(!response.ok||!data.ok)throw new Error(data.reason==='quota_exhausted'?
  mp3Only?'Já foram usadas as 10 análises MP3 deste mês.':'Já foram usadas as 10 utilizações deste mês.':
  data.reason==='mp3_required'?'O plano Intermédio aceita apenas MP3.':
  ['operation_mismatch','operation_required'].includes(data.reason)&&receipt?'Já não é possível validar esta análise. Abre o ficheiro novamente.':
  [401,403].includes(response.status)?'A sessão terminou ou perdeu acesso. Volta a entrar na tua conta.':
  response.status>=500?'Não foi possível registar a utilização. A faixa fica no dispositivo; tenta novamente.':
  'O servidor recusou o pedido. Nenhum ficheiro foi enviado.');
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
  if(somPanel&&somPanelOwner!==somOwner){somPanel.destroy();somPanel=null;}
  somPanelOwner=somOwner;
  somPanel??=api.mountSom2030(somHost,{
   masterPair:somPanelOwner,
   lang:'pt',canExport:()=>allowed&&somEnabled&&somOwner,
   authorizeExport:()=>verifySom(true),onStart:()=>verifySom(somPanelOwner),
   beforePlayback:async()=>{if(!await verifySom(somPanelOwner))return false;player.pause();return true;},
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
 ready.hidden=true;ready.removeAttribute('href');videoVariant=null;
 if(videoUrl)URL.revokeObjectURL(videoUrl);
 videoUrl=null;
}
function showVideoLink(blob,variant){
 clearVideoLink();
 videoUrl=URL.createObjectURL(blob);
 ready.href=videoUrl;
 videoVariant=variant;
 ready.download='STUDIOSB6L-Raio-X'+(variant==='som2030'?'-Som2030':'')+'.'+(blob.type.startsWith('video/mp4')?'mp4':'webm');
 ready.hidden=false;
}
quickPlay.addEventListener('click',async()=>{
 if(!selected||!allowed||busy)return;
 if(!player.paused){player.pause();return;}
 try{if(player.ended)player.currentTime=0;await player.play();}
 catch{status.textContent='Não consegui iniciar a reprodução. Tenta no leitor de áudio abaixo.';}
});
for(const event of ['play','pause','ended'])player.addEventListener(event,()=>{quickPlay.textContent=player.paused||player.ended?'▶ Play Original':'⏸ Pausar Original';});
details.addEventListener('click',()=>{fileInfo.hidden=!fileInfo.hidden;details.setAttribute('aria-expanded',String(!fileInfo.hidden));});
genre.addEventListener('change',fileSummary);
fileInput.addEventListener('change',async()=>{
 const file=fileInput.files[0];fileInput.value='';
 if(!file||busy)return;
 busy=true;clearSource();updateControls();draw();signalState.textContent='A preparar faixa…';
 fileName.hidden=false;fileName.textContent='Ficheiro selecionado: '+file.name;
 loadBox.hidden=false;loadProgress.removeAttribute('value');
 status.textContent='A ler o ficheiro no teu dispositivo…';
 controller=new AbortController();
 try{
  if(!file.size)throw new Error('O ficheiro está vazio.');
  const permission=await allowance();if(remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');
  const longForm=permission.unlimited===true;
  if(!longForm&&file.size>USER_FILE_MAX)throw new Error(permission.mp3Only?'Escolhe um MP3 até 20 MB.':'Escolhe um MP3 ou WAV até 20 MB.');
  const format=audioFormat(await file.slice(0,12).arrayBuffer(),file.name);
  if(permission.mp3Only&&format!=='MP3')throw new Error('O plano Intermédio aceita apenas ficheiros MP3 válidos.');
  if(!format)throw new Error('O ficheiro não é um MP3 ou WAV válido.');
  let bytes;
  try{bytes=await file.arrayBuffer();}
  catch{throw new Error('O navegador não conseguiu abrir este ficheiro. Se for muito grande, tenta num computador.');}
  const verifiedMp3=format==='MP3'&&isMp3AnalysisInput(bytes);
  if(permission.mp3Only&&!verifiedMp3)throw new Error('O plano Intermédio aceita apenas ficheiros MP3 válidos.');
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Offline)throw new Error('Este navegador não permite analisar áudio local.');
  status.textContent='A preparar o áudio…';
  let buffer;try {buffer=await new Offline(1,1,48000).decodeAudioData(bytes);} catch{throw new Error('Não consegui descodificar este áudio. Experimenta outro MP3 ou WAV.');}
  const audio=await analysePcm(buffer,{longForm,signal:controller.signal,onProgress:f=>{const percent=Math.round(f*100);loadProgress.value=percent;status.textContent='A analisar no dispositivo… '+percent+'%';}});
  const charts=chartRenderers(audio),operation=crypto.randomUUID();
  let paidAnalysis=permission.chargeOnAnalysis===true;
  if(!paidAnalysis){
   const current=await allowance();
   paidAnalysis=current.chargeOnAnalysis===true;
   if(remaining===0&&!paidAnalysis)throw new Error('Já foram usadas as 10 utilizações deste mês.');
  }
  if(paidAnalysis){
   if(!verifiedMp3)throw new Error('O plano Intermédio aceita apenas ficheiros MP3 válidos.');
   await allowance(operation,{format:'mp3'});
  }
  selected={audio,charts,operation,paidAnalysis,format,name:file.name,video:null};
  source=URL.createObjectURL(file);player.src=source;player.hidden=false;
  fileSummary();signalState.textContent='Análise local pronta';
  status.textContent=localVideoFormat()?'Análise pronta. Toca em «Play Original» para acompanhar os 11 gráficos.':'Análise pronta. Podes ouvir o Original; este navegador não permite descarregar vídeo.';
  draw();void presentSom(selected);
 }catch(error){signalState.textContent='Sem sinal';status.textContent=error.message||'Não foi possível analisar o ficheiro.';}
 finally{loadBox.hidden=true;busy=false;controller=null;updateControls();}
});
function somExportCurrent(result){
 return !!result&&somAnalysis===result&&allowed&&somEnabled&&somOwner&&result.exportReady===true;
}
async function exportAnalysisVideo(variant){
 const processed=variant==='som2030';
 const original=selected;
 const result=processed?somAnalysis:original;
 if(!original||busy||!result||(processed&&!somExportCurrent(result)))return;
 busy=true;updateControls();player.pause();somPanel?.pause?.();
 controller=new AbortController();
 const signal=controller.signal;
 const {buffer}= (processed?result.analysis:result.audio);
 const {charts}=result;
 exporting=true;exportingSom=processed;player.inert=true;
 const secs=Math.ceil(buffer.duration);
 let lastSecond=-1;
 const setProgress=(time)=>{
  const left=Math.max(0,Math.ceil(buffer.duration-time));
  if(left===lastSecond)return;lastSecond=left;
  progress.value=Math.min(100,Math.floor(time/buffer.duration*100));
  eta.textContent=left?'Faltam cerca de '+duration(left)+' · '+progress.value+'%':'A finalizar o ficheiro…';
 };
 const requireSom=async()=>{
  if(signal.aborted||!somExportCurrent(result))throw new DOMException('Cancelado','AbortError');
  if(!await verifySom(true))throw new Error('A exportação Som 2030 requer uma sessão de administrador ativa.');
  if(signal.aborted||!somExportCurrent(result))throw new DOMException('Cancelado','AbortError');
 };
 try{
  if(!result.video){
   if(!processed&&!original.paidAnalysis&&remaining===0)throw new Error('Já foram usadas as 10 utilizações deste mês.');
   const mobile=matchMedia('(pointer: coarse)').matches;
   const canvas=document.createElement('canvas');canvas.width=mobile?960:1280;canvas.height=mobile?540:720;
   const compositor=composeAnalysisVideoFrame({charts,duration:buffer.duration,...(processed?{title:'STUDIOSB6L RAIO-X · Som 2030'}:{})});
   job.hidden=false;cancel.disabled=false;setProgress(0);
   status.textContent=(processed?'Som 2030 · ':'')+'A exportação demora aproximadamente o tempo da faixa: '+duration(secs)+'. Mantém esta página aberta.';
   // Metrics use the same local PCM; instantiate AudioBuffer only when encoding the video.
   const audioBuffer=processed?new AudioBuffer({length:Math.round(buffer.duration*buffer.sampleRate),numberOfChannels:buffer.numberOfChannels,sampleRate:buffer.sampleRate}):buffer;
   if(processed)for(let i=0;i<buffer.numberOfChannels;i++)audioBuffer.copyToChannel(buffer.getChannelData(i),i);
   result.video=await renderLocalRxVideo({canvas,audioBuffer,fps:mobile?18:24,beforeRecording:processed?requireSom:async()=>{if(original.paidAnalysis){await allowance(original.operation,{format:'mp3',receipt:true});return;}await allowance();if(mp3Only||remaining===0)throw new Error('O acesso mudou. Abre o ficheiro novamente para continuar.');},draw:(time,target)=>{compositor(time,target);setProgress(time);},signal});
  }
  cancel.disabled=true;
  if(signal.aborted)throw new DOMException('Cancelado','AbortError');
  if(processed)await requireSom();
  else if(original.paidAnalysis)await allowance(original.operation,{format:'mp3',receipt:true});
  else await allowance(original.operation);
  showVideoLink(result.video,variant);
  ready.click();
  status.textContent=(processed?'Som 2030 · ':'')+'Descarga pedida automaticamente. Se não arrancar, toca em «Guardar vídeo no dispositivo».';
 }catch(error){
  if(!allowed&&selected)selected.video=null;
  status.textContent=error.name==='AbortError'?'Exportação cancelada. Não foi debitado nenhum crédito adicional.':error.message==='local_video_tab_hidden'?
   'O vídeo foi interrompido. Mantém este separador aberto e tenta outra vez.':
   error.message?.startsWith('local_')?'Não foi possível exportar vídeo neste navegador.':error.message||'Não foi possível descarregar.';
 }finally{exporting=exportingSom=false;player.inert=false;job.hidden=true;busy=false;controller=null;updateControls();draw();}
}
exportButton.addEventListener('click',()=>void exportAnalysisVideo('original'));
somExportButton.addEventListener('click',()=>void exportAnalysisVideo('som2030'));
cancel.onclick=()=>controller?.abort();
for(const link of document.querySelectorAll('.rx-own-nav a')) link.addEventListener('click',event=>{
 if(!exporting)return;event.preventDefault();status.textContent='O vídeo está a ser preparado. Espera pelo fim ou toca em «Cancelar exportação» antes de sair.';
});
window.addEventListener('pagehide',event=>{
 if(event.persisted){controller?.abort();return;}
 controller?.abort();somPanel?.destroy();clearVideoLink();cancelAnimationFrame(animation);if(source)URL.revokeObjectURL(source);
});
draw();allowance().then(()=>{
 status.textContent=somOwner?'Escolhe um MP3 ou WAV. O teu acesso não tem limite mensal nem limite em MB.':remaining>0?'Escolhe um MP3 ou WAV até 20 MB. O áudio e o vídeo ficam no teu dispositivo.':'Já foram usadas as 10 utilizações deste mês.';
}).catch(error=>{status.textContent=error.message;});
