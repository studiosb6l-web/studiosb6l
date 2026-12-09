import {waveEnvelope} from './som2030-dsp.mjs';
const RATE=48000, MAX=360;
function make(tag,text,className){
 const el=document.createElement(tag);if(text)el.textContent=text;if(className)el.className=className;return el;
}
function draw(svg,env){
 svg.replaceChildren();
 const node=document.createElementNS(svg.namespaceURI,'path');
 node.setAttribute('d',env.map(([lo,hi],i)=>'M'+(i+.5).toFixed(1)+' '+(50-49*hi).toFixed(1)+'V'+(50-49*lo).toFixed(1)).join(''));
 node.setAttribute('stroke','currentColor');node.setAttribute('stroke-width','.82');svg.append(node);
}
const fmt=x=>Number.isFinite(x)?x.toFixed(1):'—';
function wav(channels){
 const [L,R]=channels,n=L.length,d=new Uint8Array(44+n*6),v=new DataView(d.buffer);
 const ascii=(s,p)=>{for(let i=0;i<s.length;i++)d[p+i]=s.charCodeAt(i);};
 ascii('RIFF',0);v.setUint32(4,d.length-8,true);ascii('WAVEfmt ',8);
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
 v.setUint32(24,RATE,true);v.setUint32(28,RATE*6,true);v.setUint16(32,6,true);v.setUint16(34,24,true);
 ascii('data',36);v.setUint32(40,n*6,true);
 for(let i=0,p=44;i<n;i++){for(const s of [L[i],R[i]]){const q=Math.round(Math.max(-1,Math.min(1,s))*8388607);d[p++]=q;d[p++]=q>>8;d[p++]=q>>16;}}
 return new Blob([d],{type:'audio/wav'});
}
async function resample(src){
 const channels=src.channels,fs=src.sampleRate,n=channels[0].length;
 if(fs===RATE)return channels.map(x=>x.slice());
 const offline=new OfflineAudioContext(channels.length,Math.round(n*RATE/fs),RATE);
 const buffer=new AudioBuffer({numberOfChannels:channels.length,length:n,sampleRate:fs});
 channels.forEach((v,i)=>buffer.copyToChannel(v,i));const p=offline.createBufferSource();
 p.buffer=buffer;p.connect(offline.destination);p.start();
 const out=await offline.startRendering();return channels.map((_,i)=>out.getChannelData(i));
}
export function mountSom2030(host,options={}){
 const pair=options.masterPair===true;
 const css=new URL('./som2030-panel.css',import.meta.url).href;
 if(!Array.from(document.querySelectorAll('link[rel=stylesheet]')).some(x=>x.href===css)){const link=document.createElement('link');link.rel='stylesheet';link.href=css;document.head.append(link);}
 const pt=String(options.lang||document.documentElement.lang||'pt').toLowerCase().startsWith('pt');
 const t=(p,e)=>pt?p:e;
 const panel=make('section',null,'som2030-panel'),heading=make('h2','Som 2030');
 const toggle=make('button','Som 2030 · OFF');toggle.type='button';toggle.setAttribute('aria-pressed','false');
 const intensityRow=make('div',null,'som2030-intensity');
 const intensityText=make('span',t('Intensidade','Intensity'));
 const intensity=make('select');intensity.setAttribute('aria-label',t('Intensidade Som 2030','Som 2030 intensity'));
 for(let level=1;level<=5;level++){
  const opt=make('option',level===3?t('3 · Recomendado','3 · Recommended'):String(level));
  opt.value=String(level);intensity.append(opt);
 }
 intensity.value='3';intensity.disabled=true;intensityRow.hidden=true;intensityRow.append(intensityText,intensity);
 const notice=make('p',t('Ativa para comparar a versão Som 2030, sem alterar a fonte.','Enable to compare the Som 2030 version without editing the source.'));
 notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 const row=make('div',null,'som2030-versions');const seek=make('input');seek.type='range';seek.min='0';seek.step='.01';seek.value='0';
 seek.setAttribute('aria-label',t('Posição de comparação','Comparison position'));
 const time=make('output','0:00'),pause=make('button',t('Pausar','Pause'));pause.type='button';
 const volumeOptions=make('label',null,'som2030-match-volume'),matchVolume=make('input');
 matchVolume.type='checkbox';
 volumeOptions.append(matchVolume,make('span',t(pair?'Igualar volume entre os masters':'Igualar volume para comparar',pair?'Match volume between the masters':'Match volume for comparison')));
 const toolbar=make('div');toolbar.append(seek,time,pause,volumeOptions);toolbar.hidden=true;
 const makeCard=(name)=>{
  const card=make('section',null,'som2030-version'),title=make('h3',name),text=make('p');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 180 100');svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('width','100%');svg.setAttribute('height','96');svg.setAttribute('role','img');
  svg.setAttribute('aria-label',name+' · '+t('Forma de onda real','Measured waveform'));
  const play=make('button',pair?'Play':t('Ouvir','Listen'));play.type='button';play.setAttribute('aria-label',(pair?'Play ':t('Ouvir ','Listen to '))+name);
  const mast=make('div',null,'som2030-card-head'),state=make('span','OFF','som2030-switch-state');
  mast.append(title,state);card.append(mast,svg,text,play);row.append(card);return {card,title,svg,text,play,state};
 };
 const raw=makeCard(typeof options.baseLabel==='string'&&options.baseLabel?options.baseLabel:t('Original','Original')),fx=makeCard(t('Versão Som 2030','Som 2030 version'));fx.card.hidden=true;
 const master=pair?makeCard(t('Master','Master')):null;
 const masterSave=pair?make('button',t('Descarregar WAV Master','Download Master WAV')):null;
 const masterNotice=pair?make('p'):null;
 if(master){master.card.hidden=true;masterSave.type='button';masterSave.hidden=true;masterNotice.setAttribute('role','status');master.card.append(masterNotice,masterSave);row.insertBefore(master.card,fx.card);raw.card.hidden=true;}
 raw.play.setAttribute('aria-pressed','false');fx.play.setAttribute('aria-pressed','false');
 const keep=make('button',typeof options.keepLabel==='string'&&options.keepLabel?options.keepLabel:t('Manter original','Keep original'));keep.type='button';const save=make('button',t('Descarregar WAV Som 2030','Download Som 2030 WAV'));save.type='button';fx.card.append(keep,save);keep.hidden=pair;save.hidden=true;
 const repair=make('button',t('Experimentar redução do tom','Preview tone reduction')),undo=make('button',t('Desfazer redução','Undo tone reduction')),accept=make('button',t('Usar esta correção','Keep this correction'));
 for(const c of [repair,undo,accept]){c.type='button';c.hidden=true;fx.card.insertBefore(c,save);}
 const meter=make('div',null,'som2030-levels');meter.hidden=true;
 panel.append(heading,toggle,intensityRow,notice,meter,row,toolbar);host.append(panel);
 function showLevels(original,m,som){
  if(!pair)return;meter.replaceChildren();meter.hidden=false;
  meter.append(make('p',t('Volume medido · LUFS estimados','Measured loudness · estimated LUFS')));
  for(const [name,value] of [[t('Ficheiro de cima','Source file'),original],['Master',m],['Som 2030',som]]){
   const line=make('div'), label=make('span',name), bar=make('progress'), measurement=make('strong',Number.isFinite(value)?fmt(value)+' LUFS':'—');
   bar.max=32;bar.value=Number.isFinite(value)?Math.max(0,Math.min(32,value+36)):0;bar.setAttribute('aria-label',name+' · '+measurement.textContent);
   line.append(label,bar,measurement);meter.append(line);
  }
  if(Number.isFinite(original)&&Number.isFinite(m)&&Number.isFinite(som)){
   const difference=value=>{const delta=value-original;return (delta>=0?'+':'')+fmt(delta)+' LU';};
   meter.append(make('p','Master: '+difference(m)+' · Som 2030: '+difference(som)+t(' em relação ao ficheiro de cima.',' compared with the source file.')));
  }
 }
 let source=null,decoded=null,wet=null,masterResult=null,worker=null,active=false,epoch=0,ctx=null,nodes=[],timer=0,playing=false,choice=0,base=0,startTime=0,nextFrame=0,outGain=null,playEpoch=0,rejectRender=null,beforeRepair=null,acceptRepair=false;
 const selection=make('output','','som2030-sr');selection.setAttribute('aria-live','polite');panel.append(selection);
 const versions=[raw,fx,master];
 function selectVersion(which){
  choice=which===2&&master?2:which===1?1:0;
  versions.forEach((v,i)=>{if(!v)return;const enabled=i===choice;v.state.textContent=enabled?'ON':'OFF';v.state.dataset.on=String(enabled);});
  const summary=t('Escuta ativa: ','Selected for playback: ')+(choice===0&&pair?t('Nenhuma','None'):versions[choice].title.textContent);
  if(selection.textContent!==summary)selection.textContent=summary;
 }
 selectVersion(0);
 const allowed=()=>typeof options.canExport==='function'?options.canExport():options.canExport===true;
 function playbackGain(which){
  if(!matchVolume.checked||!wet)return 1;
  const a=pair?masterResult?.info.outputLevel:wet.info.sourceLevel,b=wet.info.outputLevel;
  const correction=Number.isFinite(a)&&Number.isFinite(b)?Math.max(-24,Math.min(0,Math.min(a,b)-(which===1?b:a))):0;
  return 10**(correction/20);
 }
 matchVolume.addEventListener('change',()=>{
  if(playing&&ctx&&outGain)outGain.gain.setTargetAtTime(playbackGain(choice),ctx.currentTime,.015);
 });
 const current=()=>playing?Math.min((decoded?.[0].length||0)/RATE,base+Math.max(0,ctx.currentTime-startTime)):base;
 function renderTime(){const s=current();seek.value=String(s);time.value=Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');options.onPosition?.(s);}
 function stop(){
  playEpoch++;base=current();playing=false;for(const v of versions)v?.play.setAttribute('aria-pressed','false');if(pair)selectVersion(0);clearInterval(timer);timer=0;
  for(const n of nodes){try{n.stop();}catch{}n.disconnect();}nodes=[];
  outGain?.disconnect();outGain=null;renderTime();
 }
 function cancel(){epoch++;worker?.terminate();worker=null;rejectRender?.(Error('Cancelled'));rejectRender=null;stop();wet=null;masterResult=null;meter.hidden=true;if(master){master.card.hidden=true;masterSave.hidden=true;}decoded=null;beforeRepair=null;acceptRepair=false;repair.disabled=false;active=false;intensity.disabled=true;intensityRow.hidden=true;selectVersion(0);fx.card.hidden=true;toolbar.hidden=true;toggle.textContent='Som 2030 · OFF';toggle.setAttribute('aria-pressed','false');options.onClear?.();}
 function setSource(next){
  cancel();intensity.value='3';base=0;renderTime();
  const valid=Array.isArray(next?.channels)&&[1,2].includes(next.channels.length)&&Number.isFinite(next.sampleRate)&&next.sampleRate>=8000&&next.sampleRate<=192000&&next.channels.every(v=>v instanceof Float32Array&&v.length===next.channels[0].length)&&next.channels[0]?.length>0&&next.channels[0].length/next.sampleRate<=MAX;
  source=valid?next:null;toggle.disabled=!source;row.hidden=!source;raw.play.hidden=true;
  notice.textContent=source?t('Fonte preservada. Liga para analisar e comparar.','Source preserved. Enable to analyse and compare.'):t('Seleciona uma fonte de até seis minutos.','Select a source up to six minutes long.');
  raw.text.textContent=source?.title||'';if(source&&!pair)draw(raw.svg,waveEnvelope(source.channels));
 }
 function schedule(){
  if(!playing)return;
  const [l,r=l]=choice===2?masterResult.channels:choice===1?wet.channels:decoded,n=l.length,begin=Math.round(base*RATE);
  for(;nextFrame<n && startTime+(nextFrame-begin)/RATE<ctx.currentTime+3;){
   const j=nextFrame,size=Math.min(2*RATE,n-j),buffer=ctx.createBuffer(2,size,RATE);
   buffer.copyToChannel(l.subarray(j,j+size),0);buffer.copyToChannel(r.subarray(j,j+size),1);
   const p=ctx.createBufferSource();p.buffer=buffer;p.connect(outGain);nodes.push(p);
   p.onended=()=>{nodes=nodes.filter(x=>x!==p);p.disconnect();};
   p.start(startTime+(j-begin)/RATE);nextFrame+=size;
  }
  renderTime();if(current()>=n/RATE){stop();base=0;renderTime();}
 }
 async function start(which){
  if(!active||!wet||!decoded||(which===2&&!masterResult))return;
  const id=epoch;
  stop();const key=playEpoch;if(base>=decoded[0].length/RATE)base=0;
  try{
   ctx||=new (window.AudioContext||window.webkitAudioContext)();
   const resume=ctx.resume();const permitted=options.beforePlayback?await options.beforePlayback():true;
   await resume;if(id!==epoch||key!==playEpoch||!active||!wet||permitted===false)return;
   selectVersion(which);host.dispatchEvent(new CustomEvent('som2030-play',{bubbles:true}));
   outGain=ctx.createGain();
   outGain.gain.value=playbackGain(which);outGain.connect(ctx.destination);
   startTime=ctx.currentTime+.04;base=Math.floor(base*RATE)/RATE;nextFrame=Math.round(base*RATE);
   playing=true;versions[choice].play.setAttribute('aria-pressed','true');schedule();timer=setInterval(schedule,170);
  }catch{if(id===epoch)notice.textContent=t('Não foi possível iniciar a reprodução.','Could not begin playback.');}
 }
 function refreshResult(src){
   const i=wet.info;
   intensity.disabled=false;
   fx.card.hidden=false;toolbar.hidden=false;raw.play.hidden=false;seek.max=String(decoded[0].length/RATE);const hasIssue=Boolean(wet.tonalIssues?.length);
   const safePeak=result=>!pair||result.info.truePeakDbtp<=-1.5+1e-4;
   const exportReady=safePeak(wet)&&!hasIssue&&!(wet.correction&&!acceptRepair);
   if(master&&masterResult){
    const m=masterResult.info,blocked=!safePeak(masterResult)||!!masterResult.tonalIssues?.length;
    master.card.hidden=false;masterSave.hidden=!allowed()||blocked;
    draw(master.svg,masterResult.waveform);
    master.text.textContent=t('Master equilibrado · 24 bits / 48 kHz · Pico verdadeiro estimado ','Balanced master · 24 bit / 48 kHz · Estimated true peak ')+fmt(m.truePeakDbtp)+' dBTP';
    masterNotice.textContent=blocked?t('WAV indisponível: revê o tom persistente ou o pico assinalado.','WAV unavailable: check the flagged tone or peak.'):'';
    showLevels(i.sourceLevel,m.outputLevel,i.outputLevel);
   }
   save.hidden=!allowed()||!exportReady;
   repair.hidden=!hasIssue||!!beforeRepair;undo.hidden=!beforeRepair;accept.hidden=!beforeRepair||hasIssue||acceptRepair;
   draw(fx.svg,wet.waveform);options.onRendered?.({channels:wet.channels,sampleRate:RATE,exportReady});
   const tuning=Number(src.tuningHz)===432?t('432 Hz de origem','Source tuned to 432 Hz'):t('Afinação preservada (432 Hz não aplicado)','Tuning preserved (432 Hz not applied)');
   fx.text.textContent=t('Estéreo · 24 bits / 48 kHz · Pico verdadeiro estimado ','Stereo · 24 bit / 48 kHz · Estimated true peak ')+fmt(i.truePeakDbtp)+' dBTP · '+t('Subgrave medido ','Measured sub-bass ')+fmt(i.subPeakDbFS)+' dBFS · '+tuning;
   const selected=[i.lowGain>1e-5?t('reforço nos ataques, não no fundo','low-end boost on hits, not in the background'):t('sem reforço de subgrave','no sub-bass boost'),i.width>1e-5?t('abertura estéreo','stereo widening'):t('sem abertura adicional','no additional widening'),i.harshPeakReduction>.01?t('controlo de aspereza','harshness control'):null,i.dictionGain>.01?t('articulação mais definida','clearer articulation'):null,i.gainDb<-.15?t('margem de pico aplicada','peak headroom applied'):null].filter(Boolean);
   const issue=wet.tonalIssues?.[0];
   if(issue){
    const channel=issue.channel===0?t('esquerdo','left'):t('direito','right');
    notice.textContent=t('Atenção: foi detetado um tom persistente no canal ','Caution: a persistent tone was detected in the ')+channel+' · '+issue.frequencyHz+' Hz · '+t('desde cerca de ','from around ')+issue.fromSeconds+' s. '+t('Ouve a comparação e experimenta a redução localizada. Pode tratar-se de uma nota musical. Por segurança, esta versão não pode ser exportada enquanto o alerta persistir; o original continua intacto.','Compare the audio and preview local reduction. This could be a musical note. Export of this version is blocked while the alert remains; the original is untouched.');
   }else if(!safePeak(wet))notice.textContent=t('Pico acima do teto de exportação. A descarga não está disponível.','Peak above export ceiling. Download is not available.');
   else if(wet.correction)notice.textContent=t('Redução localizada em pré-escuta. Ouve antes de aceitar.','Localised tone reduction in preview. Listen before accepting.');
   else if(i.intensity>=4&&i.gainDb<=-2)notice.textContent=t('Atenção: foi necessário baixar o nível para proteger os picos. Compara com o nível 3 antes de exportar.','Caution: the level was reduced to keep peaks safe. Compare with level 3 before exporting.');
   else if(pair)notice.textContent=(i.loudnessLimited||masterResult?.info.loudnessLimited||i.outputLevel-masterResult?.info.outputLevel<.7)?t('Ganho limitado para preservar a dinâmica, os graves e os picos. Vê a diferença em LU antes de escolheres.','Gain limited to preserve dynamics, bass and peaks. Check the LU difference before choosing.'):t('Compara o Master e o Som 2030. O ficheiro carregado continua intacto no leitor de cima.','Compare Master and Som 2030. The uploaded file remains untouched in the player above.');
   else notice.textContent=wet.unchanged?t('Não foi necessário alterar a faixa.','No changes were needed.'):t('ON · ','ON · ')+selected.join(' · ')+'. '+t('A escuta mantém o volume de cada ficheiro, salvo se ligares «Igualar volume».','Playback keeps each file’s level unless you enable Match volume.');
 }
 async function renderLevel(preserve=false){
  if(!source||worker)return;
  const was=preserve&&playing,which=choice;
  stop();const keepPosition=preserve?base:0;
  active=true;const id=++epoch,src=source;
  wet=null;masterResult=null;meter.hidden=true;if(master){master.card.hidden=true;masterSave.hidden=true;}beforeRepair=null;acceptRepair=false;save.hidden=true;repair.hidden=true;undo.hidden=true;accept.hidden=true;
  options.onClear?.();intensityRow.hidden=false;intensity.disabled=true;
  toggle.textContent='Som 2030 · ON';toggle.setAttribute('aria-pressed','true');
  notice.textContent=t('A analisar o equilíbrio e a dinâmica…','Analysing balance and dynamics…');
  try{
   if(options.onStart&&await options.onStart()===false)throw Error('Not authorized');
   if(id!==epoch)return;
   const pcm=decoded||await resample(src);if(id!==epoch)return;decoded=pcm;
   worker=new Worker(new URL('./som2030-worker.mjs',import.meta.url),{type:'module'});
   const reply=await new Promise((resolve,reject)=>{
    rejectRender=reject;
    worker.onmessage=({data})=>{
     if(id!==epoch)return;
     if(data.error)reject(Error(data.error));
     else if(data.result)resolve(data.result);
     else if(Number.isFinite(data.progress))notice.textContent=t('A analisar… ','Analysing… ')+Math.round(data.progress*100)+'%';
    };
    worker.onerror=()=>reject(Error('Render unavailable'));
    // Structured clone preserves the reference audio for A/B; none of the caller's buffers are detached.
    worker.postMessage({channels:pcm,intensity:Number(intensity.value),...(pair?{masterPair:true}:{})});
   });
   if(id!==epoch)return;worker.terminate();worker=null;rejectRender=null;wet=pair?reply.impact:reply;masterResult=pair?reply.master:null;
   base=Math.min(keepPosition,decoded[0].length/RATE);renderTime();
   refreshResult(src);if(was)void start(which);
  }catch{if(id===epoch){cancel();notice.textContent=t('Não foi possível criar a versão. A fonte continua intacta.','Could not render the version. The source remains intact.');}}
 }
 toggle.onclick=()=>{
  if(active){cancel();notice.textContent=t('OFF · fonte intacta.','OFF · unchanged source.');return;}
  void renderLevel();
 };
 intensity.onchange=()=>{if(active&&wet&&!worker)void renderLevel(true);};
 repair.onclick=async()=>{
  if(worker||!active||!wet||beforeRepair||!decoded||!wet.tonalIssues?.length)return;
  stop();const id=epoch,existing=wet,issue=wet.tonalIssues[0];repair.disabled=true;intensity.disabled=true;
  notice.textContent=t('A preparar uma redução estreita e reversível…','Preparing a narrow, reversible reduction…');
  try{
   if(options.onStart&&await options.onStart()===false)throw Error('Not authorized');
   if(id!==epoch||worker)return;
   worker=new Worker(new URL('./som2030-worker.mjs',import.meta.url),{type:'module'});
   const reply=await new Promise((resolve,reject)=>{
    rejectRender=reject;
    worker.onmessage=({data})=>{if(id===epoch){if(data.error)reject(Error(data.error));else if(data.result)resolve(data.result);}};
    worker.onerror=()=>reject(Error('Render unavailable'));
    worker.postMessage({channels:existing.channels,original:decoded,repair:issue,info:existing.info});
   });
   if(id!==epoch)return;
   worker.terminate();worker=null;rejectRender=null;beforeRepair=existing;acceptRepair=false;
   wet=reply;base=Math.max(0,issue.fromSeconds-.6);renderTime();refreshResult(source);
  }catch{
   if(id===epoch){worker?.terminate();worker=null;rejectRender=null;notice.textContent=t('Não foi possível testar a redução. Nada foi alterado.','Could not preview the reduction. Nothing was changed.');}
  }finally{if(id===epoch){repair.disabled=false;intensity.disabled=false;}}
 };
 undo.onclick=()=>{if(!beforeRepair)return;stop();wet=beforeRepair;beforeRepair=null;acceptRepair=false;refreshResult(source);repair.focus();};
 accept.onclick=()=>{
  if(!active||!wet?.correction||wet.tonalIssues?.length)return;
  acceptRepair=true;refreshResult(source);
  notice.textContent=t('Correção selecionada. Se mudares de ideias, podes desfazê-la.','Correction selected. You can still undo it.');
 };
 keep.onclick=()=>{if(!active||!wet)return;if(playing)void start(0);else selectVersion(0);raw.play.focus();};
 const playVersion=which=>{if(pair&&playing&&choice===which)stop();else void start(which);};
 raw.play.onclick=()=>playVersion(0);fx.play.onclick=()=>playVersion(1);if(master)master.play.onclick=()=>playVersion(2);pause.onclick=stop;
 seek.oninput=()=>{const was=playing,which=choice,target=Number(seek.value);stop();base=target;renderTime();if(was)void start(which);}; // range uses the same position for both versions
 async function download(button,isMaster){
  const id=epoch,result=isMaster?masterResult:wet;
  const available=()=>active&&result&&(isMaster?masterResult:wet)===result&&!result.tonalIssues?.length&&!(result.correction&&!acceptRepair)&&(!pair||result.info.truePeakDbtp<=-1.5+1e-4)&&allowed();
  if(!available())return;
  try{
   button.disabled=true;
   if(options.authorizeExport&&await options.authorizeExport()===false)return;
   if(id!==epoch||!available())return;
   const url=URL.createObjectURL(wav(result.channels)),anchor=make('a');
   const title=(source.title||'faixa').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(0,110);
   anchor.href=url;anchor.download=title+(isMaster?'-Master':'-Som2030')+'-24bit-48kHz.wav';
   panel.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
  }catch{if(id===epoch)notice.textContent=t('Não foi possível descarregar.','Download was unavailable.');}
  finally{button.disabled=false;}
 }
 save.onclick=()=>void download(save,false);if(masterSave)masterSave.onclick=()=>void download(masterSave,true);
 setSource(null);
 return {setSource,pause:stop,clear:()=>setSource(null),destroy(){setSource(null);ctx?.close().catch(()=>{});ctx=null;panel.remove();}};
}
