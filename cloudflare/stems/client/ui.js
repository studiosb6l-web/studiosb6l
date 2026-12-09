const $=s=>document.getElementById(s);let mesaAudioFilename="";let scannedMeta={info:{},genre:null};let ctx, source, x, result, choice, approved=null, settingsDirty=false, history=[], future=[], inputBuffer=null, inputDuration=0, loadId=0, revision=0, invalidReason="";
const steps=(n)=>document.querySelectorAll('.step').forEach((el,i)=>el.classList.toggle('on',i===n));
const report=(s)=>$('status').textContent=s;
const pointT=pt=>globalThis.stemT?.(pt)??pt;
const ctxAudio=()=>ctx??=new AudioContext();
const reviewMode=$('reviewMode');
let modeChanged=false,guidePreview=null,sourceURL='',sourceFile=null;
const player=new Audio();
player.preload='none';
function setPlay(button,active,original){
 button.setAttribute('aria-pressed',String(active));
 button.textContent=tt(active?'Ⅱ Pause':original?'▶ Play original':'▶ Play mistura');
}
function sourceReport(s){$('sourceStatus').textContent=tt(s);}
player.addEventListener('play',()=>setPlay($('sourcePlay'),true,true));
for(const event of ['pause','ended'])player.addEventListener(event,()=>setPlay($('sourcePlay'),false,true));
$('sourcePlay').onclick=async()=>{
 if(!inputBuffer||!sourceURL)return;
 if(!player.paused){player.pause();return;}
 window.dispatchEvent(new Event('b6l-mesa-playback'));stopStageAudio();
 try{if(player.getAttribute('src')!==sourceURL)player.src=sourceURL;if(player.ended)player.currentTime=0;await player.play();}
 catch{sourceReport('O leitor não abriu este formato. Processa a faixa e usa Play mistura.');}
};
window.addEventListener('b6l-mesa-playback',()=>player.pause());
window.addEventListener('pagehide',event=>{if(!event.persisted){player.removeAttribute('src');player.load();if(sourceURL)URL.revokeObjectURL(sourceURL);}});
reviewMode.onchange=()=>{
 modeChanged=true;
 const on=reviewMode.value==='auto';
 $('autoEQ').checked=on;
 $('autoEQ').dispatchEvent(new Event('change'));
 if(on&&inputBuffer&&!result&&!processing&&quotaState?.ok&&quotaState.unlimited===true)void processMesa();
 if(inputBuffer&&!result&&!processing)sourceReport(on?'Carregado. Processa o áudio para aplicar a análise automática.':'Carregado. Carrega em Processar áudio para editar manualmente.');
};
function previewGuide(buf){
 const n=Math.min(buf.raw?buf.raw.length/6:buf.length,Math.round((buf.raw?buf.rate:buf.sampleRate)*12));
 const rate=buf.raw?buf.rate:buf.sampleRate;
 const l=buf.raw?unpack24(buf.raw,0,n,0):buf.getChannelData(0).subarray(0,n);
 const r=buf.raw?unpack24(buf.raw,0,n,1):buf.getChannelData(Math.min(1,buf.numberOfChannels-1)).subarray(0,n);
 const lane={name:'Áudio original · pré-escuta',data:l,right:r,rate,gain:1,flags:[]};
 lane.bins=waveBins(lane);
 const tracks=[lane];
 return {tracks,eqTracks:tracks,gain:1,graphAnalysis:displayAnalysis([l,r],rate)};
}
function invalidate(reason){if(approved){requiresFreshDelivery=true;invalidReason=reason;approved=null;window.dispatchEvent(new Event("b6l-invalidate"));} }
const eqEnabled=()=>$('autoEQ').checked;
const currentTracks=(r=result)=>eqEnabled()?r.eqTracks:r.tracks;
const styleOption=$('musicStyle');
for(const [id,title] of B6LAutoEQ.styles){const o=document.createElement('option');o.value=id;o.textContent=title;styleOption.append(o);}
function syncEQ(){
 const control=$('genreSetup');control.hidden=!inputBuffer;
 $('eqBefore').disabled=!result||settingsDirty||processing;
 $('eqAfter').disabled=$('eqBefore').disabled||!result.eqBands.length;
 $('eqChanges').replaceChildren();if(!inputBuffer)return;
 if(!result||settingsDirty){$('eqMessage').textContent='O estilo orienta a análise. O resultado aparece depois de processares.';return;}
 const bands=result.eqBands;
 $('eqMessage').textContent=!eqEnabled()?'EQ desligado para a próxima confirmação.':bands.length?'Correções detetadas. Compara o mesmo trecho antes de confirmar.':'O EQ não encontrou necessidade de ajuste nestas bandas.';
 if(bands.length)for(const b of bands){const x=document.createElement('span');x.textContent=b.title+' · '+b.hz+' Hz · '+(b.gain>0?'+':'')+b.gain.toFixed(1)+' dB';$('eqChanges').append(x);}
}
function previewEQ(on){if(!result||settingsDirty||processing)return;const tr=on?result.eqTracks:result.tracks,n=tr[0].data.length;
 const a=choice?Math.min(n-1,Math.round(choice.q.start*tr[0].rate)):0,e=Math.min(n,a+8*tr[0].rate);
 const data=[0,1].map(ch=>{const sum=new Float32Array(e-a);for(const r of tr){const src=editable(r,a,e,ch),g=level(r,ch)*result.gain;for(let i=0;i<sum.length;i++)sum[i]+=src[i]*g;}return sum;});
 audition(data,tr[0].rate);report((on?'Com EQ':'Sem EQ')+' · '+(a/tr[0].rate).toFixed(2)+'–'+(e/tr[0].rate).toFixed(2)+' s · mesmo ganho de saída.');
}
$('eqBefore').onclick=()=>previewEQ(false);$('eqAfter').onclick=()=>previewEQ(true);
$('autoEQ').onchange=()=>{
 if(!result)return;cancelRegion();invalidate('EQ alterado: confirma de novo. A entrega anterior deixou de estar disponível.');approved=null;steps(settingsDirty?0:1);
 if(typeof window.drawWorkbench==='function')window.drawWorkbench.force=true;
 update();
};
function native24(buf){if(buf.byteLength<44)return null;const v=new DataView(buf),tag=(o,l)=>String.fromCharCode(...new Uint8Array(buf,o,l));if(tag(0,4)!=='RIFF'||tag(8,4)!=='WAVE')return null;let rate=0;for(let p=12;p+8<=v.byteLength;){const k=tag(p,4),n=v.getUint32(p+4,true);if(p+8+n>v.byteLength)return null;if(k==='fmt '&&n>=16){const f=v.getUint16(p+8,true),r=v.getUint32(p+12,true);if((f===1||(f===65534&&n>=40&&v.getUint32(p+32,true)===1))&&v.getUint16(p+10,true)===2&&v.getUint16(p+22,true)===24&&[44100,48000].includes(r))rate=r;}if(k==='data'&&rate&&n>=6&&n%6===0)return {raw:new Uint8Array(buf,p+8,n),rate,duration:n/6/rate};p+=8+n+(n%2);}return null;}
function wavDuration(buf){if(buf.byteLength<44)return null;const v=new DataView(buf),tag=(o,l)=>String.fromCharCode(...new Uint8Array(buf,o,l));if(tag(0,4)!=='RIFF'||tag(8,4)!=='WAVE')return null;let align=0,rate=0;for(let p=12;p+8<=v.byteLength;){const k=tag(p,4),n=v.getUint32(p+4,true);if(p+8+n>v.byteLength)return null;if(k==='fmt '&&n>=16&&[1,3,65534].includes(v.getUint16(p+8,true))){rate=v.getUint32(p+12,true);align=v.getUint16(p+20,true);}if(k==='data'&&rate&&align&&n%align===0)return n/align/rate;p+=8+n+(n%2);}return null;}
async function loadMesaAudio(file){
 if(!file||processing)return false;
 const ticket=++loadId;mesaAudioFilename=file.name;stopStageAudio();player.removeAttribute('src');player.load();
 if(sourceURL)URL.revokeObjectURL(sourceURL);
 sourceURL='';sourceFile=file;guidePreview=null;studioOp=null;confirmedOp=null;
 invalidate('Novo áudio carregado. A entrega anterior deixou de estar disponível.');
 requiresFreshDelivery=false;scannedMeta={info:{},genre:null};result=null;x=null;inputBuffer=null;
 inputDuration=0;choice=null;settingsDirty=false;history=[];future=[];
 update();steps(0);report('A abrir ficheiro…');sourceReport('A carregar áudio…');
 $('sourceLoading').hidden=false;$('choose').textContent=file.name;
 try{
  if(file.size>250*1024*1024)throw Error('Esta prévia aceita ficheiros até 250 MB.');
  const bytes=await file.arrayBuffer();if(ticket!==loadId)return false;
  const detected=B6LMetadata.inspect(bytes),fileDuration=wavDuration(bytes);
  const buf=native24(bytes)??await ctxAudio().decodeAudioData(bytes);
  if(ticket!==loadId)return false;
  const duration=fileDuration??buf.duration;
  if(duration>LIMIT)throw Error('Esta prévia aceita até 6 minutos.');
  if(!(duration>0))throw Error('O ficheiro não contém áudio.');
  guidePreview=previewGuide(buf);inputBuffer=buf;inputDuration=duration;scannedMeta=detected;
  sourceURL=URL.createObjectURL(sourceFile);styleOption.value=detected.genre||'none';
  $('genreHint').textContent=detected.genre?tt('Sugestão dos metadados. Podes escolher outro estilo.'):tt('Sem género reconhecido nos metadados. A opção neutra não adivinha o estilo.');
  sourceReport('Áudio pronto · '+duration.toFixed(1)+' s. Usa Play original ou começa a revisão.');
  report('Áudio pronto · Play original disponível. Processa para rever, confirmar e separar.');
  update();
  if(!quotaState)await statusQuota();
  if(ticket!==loadId)return false;
  if(quotaState?.ok&&quotaState.unlimited===true&&!modeChanged){reviewMode.value='auto';$('autoEQ').checked=true;}
  if(reviewMode.value==='auto'&&quotaState?.ok&&quotaState.unlimited===true)void processMesa(true);
 }catch(e){if(ticket===loadId){inputBuffer=null;guidePreview=null;sourceReport('Não foi possível abrir o áudio. '+(e.message||''));report($('sourceStatus').textContent);}}
 finally{if(ticket===loadId){$('sourceLoading').hidden=true;update();}}
 return ticket===loadId&&!!inputBuffer;
}
$('audio').onchange=()=>loadMesaAudio($('audio').files[0]);
for(const id of ['mode','count','profile','rate','musicStyle'])$(id).onchange=()=>{if(result){cancelRegion();settingsDirty=true;invalidate('Configuração alterada: exportação e separação anteriores invalidadas. Processa e confirma de novo.');report('Configuração alterada · processa de novo para aplicar.');steps(0);update()}};
let processing=false;
async function processMesa(automatic=false){if(!inputBuffer||processing)return;if(!automatic)stopStageAudio();const ticket=loadId,buf=inputBuffer,style=styleOption.value,format=$('rate').value,rate=parseInt(format,10),pcmBits=format.endsWith('-16')?16:24,mode=$('mode').value,count=Number($('count').value),profile=$('profile').value;processing=true;update();sourceReport('A analisar… O original continua disponível.');try{if(!await reserveQuota()){sourceReport('Não foi possível confirmar o acesso. Verifica a sessão e tenta Processar áudio.');report($('sourceStatus').textContent);return;}report('A analisar a guia e a preparar as camadas…');
 let pair;if(buf.raw&&buf.rate===rate){pair=[unpack24(buf.raw,0,buf.raw.length/6,0),unpack24(buf.raw,0,buf.raw.length/6,1)];}else{const rr=new OfflineAudioContext(2,Math.round(inputDuration*rate),rate),n=rr.createBufferSource();if(buf.raw){const c=ctxAudio().createBuffer(2,buf.raw.length/6,buf.rate);for(let j=0;j<2;j++)c.copyToChannel(unpack24(buf.raw,0,buf.raw.length/6,j),j);n.buffer=c;}else n.buffer=buf;n.connect(rr.destination);n.start();const rendered=await rr.startRendering();pair=[rendered.getChannelData(0),rendered.getChannelData(1)];}
 await new Promise(r=>setTimeout(r,25));if(ticket!==loadId)return;
 S=rate;result=null;x=null;allPoints();
 const r=process(pair,mode,count,profile);r.eqBands=B6LAutoEQ.analyze(r.tracks,channel,level,style);r.eqTracks=B6LAutoEQ.materialize(r.tracks,r.eqBands);r.gain=Math.min(headroom(r.tracks),r.eqTracks===r.tracks?1:headroom(r.eqTracks));r.style=style;r.pcmBits=pcmBits;for(const lane of r.tracks)lane.bins=waveBins(lane);result=r;x=pair[0];choice=null;invalidate('Sessão reprocessada: é preciso confirmar a nova mistura.');approved=null;history=[];future=[];
 settingsDirty=format!==$('rate').value||mode!==$('mode').value||count!==Number($('count').value)||profile!==$('profile').value||style!==styleOption.value;
 let flags=r.tracks.reduce((acc,t)=>acc+t.flags.length,0);report(settingsDirty?'Configuração alterada durante o processamento. Processa de novo.':r.tracks.length+' pistas alinhadas · '+flags+' pontos a rever · recuo automático ativo');steps(settingsDirty?0:1);
 sourceReport('Análise pronta. Ouve a mistura ou revê um trecho manualmente antes de separar.');
}catch(e){sourceReport('Não foi possível processar a guia. '+String(e.message||e));report($('sourceStatus').textContent);}
finally{processing=false;update();}}
$('process').onclick=()=>processMesa();
function stopStageAudio(){cancelRegion();player.pause();if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}setPlay($('play'),false,false);}
function audition(data,rate=S){window.dispatchEvent(new Event('b6l-mesa-playback'));stopStageAudio();const pair=data instanceof Float32Array?[data]:data,c=ctxAudio();c.resume();if(source)try{source.stop()}catch{};source=c.createBufferSource();const b=c.createBuffer(pair.length,pair[0].length,rate);pair.forEach((v,i)=>b.copyToChannel(v,i));source.buffer=b;source.connect(c.destination);source.start();return source;}
// Region auditions are queued in short stereo buffers, rather than copying an
// entire multi-minute mark into memory. Both modes use the exact same frames.
let regionJob=null;
function cancelRegion(){
 const job=regionJob;if(job){regionJob=null;clearTimeout(job.timer);for(const n of job.nodes){n.onended=null;try{n.stop();}catch{}n.disconnect();}job.nodes.clear();}
 $('stopRegion').disabled=true;
}
function regionFrame(start,rate,length){return Math.max(0,Math.min(length,Math.round(start*rate)));}
function previewRegion(withContext){
 if(!result||!choice||settingsDirty||processing)return;
 const rows=currentTracks(), k=result.tracks.indexOf(choice.r), rate=rows[0].rate, n=rows[0].data.length;
 const a=regionFrame(choice.q.start,rate,n),end=regionFrame(choice.q.end,rate,n);
 if(k<0||end<=a)return;
 window.dispatchEvent(new Event('b6l-mesa-playback'));cancelRegion();if(source){source.onended=null;try{source.stop();}catch{}source=null;}
 setPlay($('play'),false,false);const c=ctxAudio();const resume=c.resume();
 const job=regionJob={nodes:new Set(),cursor:a,when:c.currentTime+.035,timer:null};
 resume.catch(()=>{if(regionJob===job){cancelRegion();report(pointT('Pré-escuta parada'));}});
 const toPlay=withContext?rows:[rows[k]],gain=result.gain,chunk=Math.round(rate*1.5);
 $('stopRegion').disabled=false;
 const title=pointT(withContext?'A ouvir em contexto':'A ouvir a pista isolada');
 report(title+' · '+pointT(choice.r.name)+' · '+pointTime(a/rate)+'–'+pointTime(end/rate));
 function queue(){
  if(regionJob!==job)return;
  while(job.cursor<end&&job.when<c.currentTime+3.1){
   const at=job.cursor,tail=Math.min(end,at+chunk),buffer=c.createBuffer(2,tail-at,rate);
   for(const r of toPlay){
    const stems=approvedStem(r,gain,at,tail);
    for(let ch=0;ch<2;ch++){const dest=buffer.getChannelData(ch),stem=stems[ch];for(let i=0;i<dest.length;i++)dest[i]+=stem[i];}
   }
   const part=c.createBufferSource();part.buffer=buffer;part.connect(c.destination);job.nodes.add(part);
   part.onended=()=>{
    job.nodes.delete(part);part.disconnect();
    if(regionJob===job&&job.cursor>=end&&!job.nodes.size){cancelRegion();report(pointT('Trecho terminado'));}
   };
   const scheduled=Math.max(job.when,c.currentTime+.01);
   part.start(scheduled);job.when=scheduled+buffer.duration;job.cursor=tail;
  }
  if(job.cursor<end)job.timer=setTimeout(queue,250);
 }
 queue();
}
$('solo').onclick=()=>previewRegion(false);
$('context').onclick=()=>previewRegion(true);
$('stopRegion').onclick=()=>{cancelRegion();report(pointT('Pré-escuta parada'));};
$('advance').addEventListener('click',stopStageAudio);
$('play').onclick=()=>{
 if(!result||settingsDirty||processing)return;
 if($('play').getAttribute('aria-pressed')==='true'){stopStageAudio();report('Reprodução em pausa.');return;}
 try{
  const node=audition(approved?.master??mix(currentTracks(),result.gain),result.tracks[0].rate);
  setPlay($('play'),true,false);node.onended=()=>{if(source===node){source=null;node.disconnect();setPlay($('play'),false,false);}};
  report('A ouvir a mistura com as correções atuais.');
 }catch(e){setPlay($('play'),false,false);report('Não foi possível ouvir a mistura. '+String(e.message||e));}
};
const totals=()=>{const flags=result?.tracks.flatMap(r=>r.flags)??[],alerts=flags.filter(q=>!q.manual);return {total:alerts.length,done:alerts.filter(q=>q.action).length,edits:flags.filter(q=>q.action==='silenciar'||q.action==='cortar').length};};
function pointTime(sec){
 const ms=Math.round(sec*1000),m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60;
 return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
let orderedSession=null, orderedPoints=[], pointLookup=new Map();
function allPoints(){
 if(orderedSession!==result){
  orderedSession=result;
  orderedPoints=(result?.tracks||[]).flatMap((r,i)=>r.flags.flatMap((q,j)=>q.manual?[]:[{r,q,i,j}])).sort((a,b)=>a.q.start-b.q.start||a.i-b.i||a.j-b.j);
  pointLookup=new Map(orderedPoints.map(({q},i)=>[q,i]));
 }
 return orderedPoints;
}
function reviewState(action){return pointT(action==='cortar'?'Cortado':action==='silenciar'?'Silenciado':action==='manter'?'Revisto':'Original');}
function updatePointControls(valid){
 const ordered=allPoints(),points=valid?ordered:[],at=choice&&valid?(pointLookup.get(choice.q)??-1):-1;
 $('pointPrev').disabled=!points.length||at===0;
 $('pointNext').disabled=!points.length||at===points.length-1;
 const summary=at>=0?pointT('Ponto {current} de {total}').replace('{current}',String(at+1)).replace('{total}',String(points.length)):points.length?pointT('{total} pontos sinalizados').replace('{total}',String(points.length)):pointT('Sem pontos sinalizados');
 $('pointCount').textContent=summary;
 const detail=valid&&!!choice;
 $('pointPrompt').hidden=detail;$('pointFacts').hidden=!detail;
 if(detail){
  const {r,q}=choice,rate=r.rate;
  const a=regionFrame(q.start,rate,r.data.length),b=regionFrame(q.end,rate,r.data.length);
  $('pointTrack').textContent=pointT(r.name);
  $('pointInterval').textContent=pointTime(a/rate)+'–'+pointTime(b/rate);
  $('pointState').textContent=reviewState(q.action);$('pointState').dataset.state=q.action||'original';
  $('pointReason').textContent=pointT(q.kind);
 }
}
function revealPoint(refocus=false){
 const marker=$('tracks').querySelector('.flag.active');if(!marker)return;
 const vertically=$('tracks'), horizontally=$('timelineScroll'), m=marker.getBoundingClientRect(), vs=vertically.getBoundingClientRect(), hs=horizontally.getBoundingClientRect();
 const lane=marker.closest('.lane').getBoundingClientRect();
 if(lane.top<vs.top||lane.bottom>vs.bottom)vertically.scrollTop+=lane.top-vs.top-(vertically.clientHeight-lane.height)/2;
 if(m.left<hs.left+8||m.left>=hs.right-28)horizontally.scrollLeft+=m.left-hs.left-horizontally.clientWidth*.22;
 if(refocus)marker.focus({preventScroll:true});
}
function choosePoint(r,q,refocus=false){
 cancelRegion();choice={r,q};update();revealPoint(refocus);
}
function movePoint(delta){
 const set=allPoints(),at=choice?(pointLookup.get(choice.q)??-1):-1;
 const target=set[at<0?(delta>0?0:set.length-1):at+delta];if(target)choosePoint(target.r,target.q);
}
$('pointPrev').onclick=()=>movePoint(-1);
$('pointNext').onclick=()=>movePoint(1);
const manualForm=$('manualReview'),manualStart=$('manualStart'),manualEnd=$('manualEnd'),manualError=$('manualError');
let manualSession=null,manualDraft=null;
function updateManualControls(valid){
 if(manualSession!==result){
  manualSession=result;manualDraft=null;manualForm.reset();manualError.hidden=true;
 }
 manualForm.hidden=!valid;
 if(valid){const lane=result.tracks[0];manualStart.max=manualEnd.max=String(lane.data.length/lane.rate);}
}
for(const input of [manualStart,manualEnd])input.addEventListener('input',()=>{manualError.hidden=true;});
manualForm.addEventListener('submit',e=>{
 e.preventDefault();if(!result||processing||settingsDirty)return;
 const r=result.tracks[0],rate=r.rate,n=r.data.length,limit=n/rate;
 const start=manualStart.valueAsNumber,end=manualEnd.valueAsNumber;
 const a=regionFrame(start,rate,n),b=regionFrame(end,rate,n);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>limit||a>=b){
  manualError.textContent=pointT('Indica um intervalo válido entre 0 e {duration} s.').replace('{duration}',String(limit));manualError.hidden=false;return;
 }
 manualError.hidden=true;
 let q=r.flags.find(q=>q.manual&&q.start===a/rate&&q.end===b/rate);
 if(q){manualDraft=null;choosePoint(r,q);return;}
 manualDraft={start:a/rate,end:b/rate,kind:'Seleção manual',manual:true};
 choosePoint(r,manualDraft);
});
function refreshEdit(){cancelRegion();invalidate('Revisão alterada: a entrega anterior foi invalidada. Confirma a nova mistura e separa novamente antes de descarregar.');steps(1);const t=totals();report(t.edits+' correções aplicadas · '+(t.total-t.done)+' pontos pendentes.');update();}
function change(value){if(!choice||settingsDirty)return;const {r,q}=choice;const from=q.action??null;if(from===value)return;if(q.manual&&!r.flags.includes(q)){r.flags.push(q);manualDraft=null;}history.push({r,q,from,to:value});future=[];q.action=value;refreshEdit();}
for(const [id,value] of [['mute','silenciar'],['cut','cortar'],['keep','manter'],['revert',null]])$(id).onclick=()=>change(value);
$('undo').onclick=()=>{const h=history.pop();if(!h)return;h.q.action=h.from;choice={r:h.r,q:h.q};future.push(h);refreshEdit();};
$('redo').onclick=()=>{const h=future.pop();if(!h)return;h.q.action=h.to;choice={r:h.r,q:h.q};history.push(h);refreshEdit();};
function confirmMix(){cancelRegion();approved=renderSession(currentTracks(),result.gain);approved.rev=++revision;approved.eqEnabled=eqEnabled();approved.eqBands=eqEnabled()?result.eqBands:[];approved.musicStyle=result.style;approved.pcmBits=result.pcmBits;approved.sourceInfo={...scannedMeta.info};approved.requiresFreshDelivery=requiresFreshDelivery;approved.operation=confirmedOp;invalidReason="";steps(2);const t=totals(),db=approved.peak?(20*Math.log10(approved.peak)).toFixed(1)+' dBFS':'silêncio';report('Revisão confirmada · '+t.edits+' correções · Pico de amostra do master: '+db+'.');update();window.dispatchEvent(new Event('b6l-master-confirmed'));};
$('confirm').onclick=()=>{const t=totals(),left=t.total-t.done;if(left>0){$('remaining').textContent=left+' pontos continuam pendentes. Se continuares, serão exportados sem novas correções manuais.';$('reviewModal').showModal();}else confirmMix();};
$('reviewBack').onclick=()=>$('reviewModal').close();
$('reviewAnyway').onclick=()=>{$('reviewModal').close();confirmMix();};
function saveAs(filename,data,type){let a=document.createElement('a');let url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
async function zip(files,stillValid=()=>true){
 const enc=new TextEncoder(),locals=[],centrals=[],table=Uint32Array.from({length:256},(_,c)=>{for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});let offset=0,clen=0;
 for(const [name,make] of files){if(!stillValid())throw Error('A revisão mudou.');const n=enc.encode(name),b=await make();let crc=-1;
  for(let o=0;o<b.size;o+=1024*1024){const bytes=new Uint8Array(await b.slice(o,o+1024*1024).arrayBuffer());for(const v of bytes)crc=(crc>>>8)^table[(crc^v)&255];}
  crc^=-1;let l=new Uint8Array(30+n.length),c=new Uint8Array(46+n.length),L=new DataView(l.buffer),C=new DataView(c.buffer);
  L.setUint32(0,0x04034b50,true);C.setUint32(0,0x02014b50,true);L.setUint16(4,20,true);L.setUint16(12,33,true);C.setUint16(14,33,true);C.setUint16(4,20,true);C.setUint16(6,20,true);L.setUint32(14,crc,true);C.setUint32(16,crc,true);L.setUint32(18,b.size,true);L.setUint32(22,b.size,true);C.setUint32(20,b.size,true);C.setUint32(24,b.size,true);L.setUint16(26,n.length,true);C.setUint16(28,n.length,true);C.setUint32(42,offset,true);l.set(n,30);c.set(n,46);locals.push(l,b);centrals.push(c);offset+=l.length+b.size;clen+=c.length;
 }
 let e=new Uint8Array(22),E=new DataView(e.buffer);E.setUint32(0,0x06054b50,true);E.setUint16(8,files.length,true);E.setUint16(10,files.length,true);E.setUint32(12,clen,true);E.setUint32(16,offset,true);return new Blob([...locals,...centrals,e],{type:'application/zip'});
}

function el(name,cl,t){let a=document.createElement(name);if(cl)a.className=cl;if(t)a.textContent=t;return a}
function graph(id,metric,color){let c=$(id),g=c.getContext('2d'),w=c.width,h=c.height,gp=result?.frames||[];g.clearRect(0,0,w,h);for(let i=1;i<4;i++){g.strokeStyle='#253149';g.beginPath();g.moveTo(0,h*i/4);g.lineTo(w,h*i/4);g.stroke();}if(!gp.length)return;const d=x.length/S;if(choice){g.fillStyle='#ed5f6c42';g.fillRect(choice.q.start/d*w,0,(choice.q.end-choice.q.start)/d*w,h);}g.beginPath();gp.forEach((v,j)=>{let y=h-5-(h-10)*Math.min(1,metric==='r'?v.r*4:v.confidence),px=w*j/Math.max(1,gp.length-1);j?g.lineTo(px,y):g.moveTo(px,y);});g.lineTo(w,h);g.lineTo(0,h);g.closePath();g.fillStyle=color+'28';g.fill();g.beginPath();gp.forEach((v,j)=>{let y=h-5-(h-10)*Math.min(1,metric==='r'?v.r*4:v.confidence),px=w*j/Math.max(1,gp.length-1);j?g.lineTo(px,y):g.moveTo(px,y);});g.strokeStyle=color;g.lineWidth=2;g.stroke();}
function renderEQSummary(box,snapshot){
 if(!box)return;box.hidden=!snapshot;box.replaceChildren();if(!snapshot)return;
 const title=document.createElement('strong');title.textContent=tt(snapshot.eqBands.length?'EQ automático aplicado ao master':snapshot.eqEnabled?'Análise de EQ: não houve ajustes':'EQ desligado na versão confirmada');box.append(title);
 for(const b of snapshot.eqBands){const node=document.createElement('span');node.textContent=tt(b.title)+' · '+b.hz+' Hz · '+(b.gain>0?'+':'')+b.gain.toFixed(1)+' dB';box.append(document.createTextNode(' '),node);}
}
function update(){syncEQ();renderEQSummary($('eqReviewSummary'),approved);const valid=result&&!settingsDirty&&!processing, shown=result||guidePreview,t=$('tracks'),scroll=t.scrollTop; $('audio').disabled=processing;$('sourcePlay').disabled=!inputBuffer;$('process').disabled=!inputBuffer||processing;$('invalid').hidden=!invalidReason;$('invalid').textContent=invalidReason;$('confirm').disabled=!valid||processing;$('advance').disabled=!valid||!approved;$('play').disabled=!valid;for(let id of ['solo','context','mute','cut','keep','revert'])$(id).disabled=!valid||!choice||(id==='revert'&&!choice.q.action);
$('undo').disabled=!valid||!history.length;$('redo').disabled=!valid||!future.length;
const counts=totals();$('reviewed').textContent=counts.done+' revistos';$('pending').textContent=(counts.total-counts.done)+' pendentes';$('progress').max=counts.total||1;$('progress').value=counts.done;
updatePointControls(valid);updateManualControls(valid);
$('scope').textContent=choice?'TRECHO':'GERAL';$('bpm').textContent=shown?.graphAnalysis?.bpm?shown.graphAnalysis.bpm+' BPM':'—';$('root').textContent=shown?.graphAnalysis?.root!=null?['Dó','Dó♯','Ré','Mi♭','Mi','Fá','Fá♯','Sol','Lá♭','Lá','Si♭','Si'][shown.graphAnalysis.root]:'—' ;if(typeof drawWorkbench==='function')drawWorkbench();$('ticks').replaceChildren();if(!shown){if(!t.firstElementChild?.classList.contains('empty'))t.replaceChildren(el('div','empty','Seleciona o áudio para começar.'));return;}
const dur=shown.tracks[0].data.length/shown.tracks[0].rate;for(let j=0;j<9;j++)$('ticks').append(el('span','',(dur*j/8).toFixed(dur<8?1:0)+' s'));t.replaceChildren();
shown.tracks.forEach((r,j)=>{let lane=el('div','lane'+(choice?.r===r?' hot':'')),name=el('div','name'), w=el('div','wave'), c=el('canvas');name.append(el('i'), document.createTextNode(r.name));lane.append(name,w);w.append(c);t.append(lane);c.width=640;c.height=24;c.setAttribute('aria-label','Forma de onda '+r.name);let g=c.getContext('2d'),raw=r.bins, max=j===0?.48:.45;g.fillStyle=j===0?'#d8b478':['#59bda9','#76a2bf','#8ca8dc'][j%3];for(let u=0;u<c.width;u++){let p=raw[u]||0;const at=(u+.5)/c.width*dur;if(r.flags.some(q=>q.action&&q.action!=='manter'&&at>=q.start&&at<q.end))p=0;let h=Math.min(11,p/max*11);g.fillRect(u,12-h,1,Math.max(1,2*h));}
for(let q of (j===0&&manualDraft?[...r.flags,manualDraft]:r.flags)){let b=el('button','flag'+(q.manual?' manual-flag':'')+(choice?.q===q?' active':'')+(q.action==='manter'?' reviewed':q.action?' fixed':'')+(q.action==='cortar'?' cut':''),q.action?'✓':'');b.type='button';b.style.left=q.start/dur*100+'%';b.style.width=(q.end-q.start)/dur*100+'%';b.title=pointT(r.name)+' · '+pointTime(q.start)+'–'+pointTime(q.end)+' · '+reviewState(q.action)+' · '+pointT(q.kind);b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(choice?.q===q));b.onclick=()=>choosePoint(r,q,document.activeElement===b);w.append(b);}});t.scrollTop=scroll;}
report(globalThis.B6L_BROWSER_ONLY !== false ? 'No modo navegador, o áudio, a mistura e os ficheiros exportados são processados no teu dispositivo. A STUDIOSB6L não recebe nem guarda áudio, nomes de ficheiros ou histórico de descargas. Para o limite do plano, fica apenas o contador mensal de utilizações. Os ficheiros que guardas ficam no teu dispositivo.' : 'A revisão é processada no navegador. A separação e a conversão para MP3 enviam a mistura aprovada ao servidor.');update();
