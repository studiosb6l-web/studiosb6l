import {makeOutput,metadata} from './acompanhamento-export.mjs';
import {checksum,inspectHistory,saveHistory,normalizeBaseIsrc,createPreflight} from './acompanhamento-quality.mjs';
const $=s=>document.getElementById(s), rate=48000;
const asset='assets/acompanhamento/';
const ids=['piano','violin','strings','brass','synth','percussion'];
let access=null, active=null, url=null;
const check=signal=>{if(signal.aborted)throw new DOMException('Cancelado','AbortError');};
function closeDownload(){$('hash').textContent='';if(url)URL.revokeObjectURL(url);url=null;$('download').hidden=true;$('download').removeAttribute('href');}
$('controls').addEventListener('change',closeDownload);
$('cancel').addEventListener('click',()=>active?.abort());
addEventListener('pagehide',()=>{active?.abort();closeDownload();});
async function fetchAccess(){
 const r=await fetch('/api/stems/status',{cache:'no-store',credentials:'same-origin'}),d=await r.json();
 if(!r.ok||d.ok!==true||d.accompaniment!==true||typeof d.accompanimentOwner!=='boolean')throw Error('Módulo indisponível nesta conta.');
 return {seconds:d.accompanimentOwner?480:300,bytes:d.accompanimentOwner?150_000_000:100_000_000};
}
function preflight(file,limits,signal){return new Promise((ok,fail)=>{
 const audio=new Audio(),u=URL.createObjectURL(file);
 const done=(msg)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);audio.removeAttribute('src');audio.load();URL.revokeObjectURL(u);msg?fail(msg):ok();};
 const cancel=()=>done(new DOMException('Cancelado','AbortError'));const timer=setTimeout(()=>done(Error('Não foi possível ler a duração deste ficheiro.')),12000);
 audio.onloadedmetadata=()=>{const t=audio.duration;done(!Number.isFinite(t)||t<1||t>limits.seconds+.05?Error('A duração excede o limite desta conta ou não pôde ser lida.'):null);};
 audio.onerror=()=>done(Error('Não foi possível ler o WAV ou MP3.'));
 signal.addEventListener('abort',cancel,{once:true});audio.preload='metadata';audio.src=u;
});}
function analysis(mono,signal,unpitched){return new Promise((ok,fail)=>{
 const w=new Worker(new URL('./acompanhamento-analyze.mjs',import.meta.url),{type:'module'});
 const stop=()=>{w.terminate();signal.removeEventListener('abort',cancel);};const cancel=()=>{stop();fail(new DOMException('Cancelado','AbortError'));};
 signal.addEventListener('abort',cancel,{once:true});w.onmessage=({data})=>{stop(); data.error?fail(Error('A análise não ficou concluída.')):ok(data.events);};
 w.onerror=()=>{stop();fail(Error('A análise local falhou.'));};w.postMessage({pcm:mono.buffer,unpitched},[mono.buffer]);
});}
function preanalyse(buffer){const l=buffer.getChannelData(0),r=buffer.getChannelData(buffer.numberOfChannels-1);
 const mono=new Float32Array(Math.floor(buffer.length/12));let peak=0;
 for(let j=0;j<mono.length;j++){let sum=0;for(let i=j*12;i<j*12+12;i++){const a=l[i],b=r[i];peak=Math.max(peak,Math.abs(a),Math.abs(b));sum+=a+b;}mono[j]=sum/24;}
 for(let i=mono.length*12;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
 return {mono,peak};
}
async function loadSound(ctx,id,signal){
 const r=await fetch(asset+'manifest.json',{signal,credentials:'same-origin'}), m=await r.json();
 const s=(m.samples??[]).find(x=>x.id===id);
 if(!r.ok||!s||s.path!==id+'.wav'||m.license!=='CC0-1.0'||s.sourceLicense!=='CC0-1.0'||!/^[a-f0-9]{64}$/.test(s.sha256)||!(s.rootMidi===null||Number.isFinite(s.rootMidi)))throw Error('Amostra não validada na biblioteca.');
 const u=await fetch(asset+s.path,{signal,credentials:'same-origin'});if(!u.ok)throw Error('A amostra não está disponível.');
 const raw=await u.arrayBuffer();if(raw.byteLength>900000)throw Error('Amostra demasiado grande.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==s.sha256)throw Error('O ficheiro da biblioteca não confere.');
 const b=await ctx.decodeAudioData(raw);
 // Calibrate sampler assets, not the input mix: identical profiles remain useful with quiet sources.
 let sum=0,count=0,p=0;
 for(let ch=0;ch<b.numberOfChannels;ch++){
  const c=b.getChannelData(ch);for(let i=0;i<c.length;i++){
   p=Math.max(p,Math.abs(c[i]));if(i<.62*b.sampleRate){sum+=c[i]**2;count++;}
  }
 }
 if(!p||!sum)throw Error('Amostra sem sinal utilizável.');
 const calibration=Math.min(.91/p,.17/Math.sqrt(sum/count));
 for(let ch=0;ch<b.numberOfChannels;ch++){
  const c=b.getChannelData(ch);for(let i=0;i<c.length;i++)c[i]*=calibration;
 }
 if(b.duration>.001&&b.duration<5)return {sample:b,root:s.rootMidi===null?null:69+12*Math.log2((s.measuredFundamentalHz||s.rootFrequencyHz)/440),license:s.sourceLicense,source:s.source,sha256:hash};
 throw Error('A duração da amostra não é válida.');
}
const level=(t,env)=>t<env.a?t/env.a:t>env.d-env.r?Math.max(0,(env.d-t)/env.r):1;
function choosePitch(pc,root){
 let found=0,best=Infinity;for(let n=48;n<=92;n++)if(n%12===pc&&Math.abs(root-n)<best){found=n;best=Math.abs(root-n);}
 return found;
}
const pause=()=>new Promise(r=>setTimeout(r,0));
function matchEvents(buffer,sound,events,soft){
 const root=sound.root,s=sound.sample;
 return events.map((x,i)=>{
  const ratio=root===null?1:2**((choosePitch(x.pc,root)-root)/12);
  const d=Math.min(root===null?.33:1.28,s.duration/ratio), a=Math.min(d*.24,root===null?.012:.045),r=Math.min(d*.35,.27);
  const phrase=Math.min(2,Math.floor(3*x.at/buffer.duration)),variation=[.9,1.08,.93][phrase];
  const micro=[-.005,.002,.006,.003][i%4];
  return {...x,at:x.at+micro,ratio,d,a,r,eq:[3600,4450,3950][phrase],
    v:Math.min(root===null?.08:.14,Math.max(.022,x.level*(soft?.36:.58)*variation*(.95+.025*(i%4))))};
 }).filter(x=>x.at+x.d<=buffer.duration);
}
async function renderSpan(buffer,sound,events,scale,begin,end,signal){
 check(signal);const guard=5760,start=Math.max(0,begin-guard),n=end-start,t0=start/rate,t1=end/rate;
 const l=buffer.getChannelData(0),r=buffer.getChannelData(buffer.numberOfChannels-1);
 const block=new OfflineAudioContext(2,n,rate),src=block.createBufferSource(), gain=block.createGain();
 const dry=block.createBuffer(2,n,rate);dry.copyToChannel(l.subarray(start,end),0);dry.copyToChannel(r.subarray(start,end),1);
 gain.gain.value=scale;gain.connect(block.destination);src.buffer=dry;src.connect(gain);src.start();
 // The dry mix is not filtered or compressed. Only the accompaniment is treated.
 const hi=block.createBiquadFilter(),lo=block.createBiquadFilter(),comp=block.createDynamicsCompressor();
 hi.type='highpass';hi.frequency.value=105;hi.Q.value=.55;
 lo.type='lowpass';lo.frequency.value=4200;lo.Q.value=.55;
 comp.threshold.value=-24;comp.knee.value=9;comp.ratio.value=1.65;comp.attack.value=.012;comp.release.value=.13;
 hi.connect(lo);lo.connect(comp);comp.connect(gain);
 const latency=.006; // Web Audio compressor's lookahead: align the layer to its detected attack.
 for(const a of events){
  const origin=a.at-latency,from=Math.max(t0,origin),to=Math.min(t1,origin+a.d);
  if(to<=from)continue;
  const node=block.createBufferSource(),en=block.createGain(),tone=block.createBiquadFilter();node.buffer=sound.sample;node.playbackRate.value=a.ratio;tone.type='lowpass';tone.frequency.value=a.eq;tone.Q.value=.50;node.connect(en);en.connect(tone);tone.connect(hi);
  const v=t=>a.v*level(t-origin,a);en.gain.setValueAtTime(v(from),from-t0);
  for(const time of [origin+a.a,origin+a.d-a.r,to])if(time>from&&time<=to)en.gain.linearRampToValueAtTime(v(time),time-t0);
  node.start(from-t0,(from-origin)*a.ratio);node.stop(to-t0);
 }
 const b=await block.startRendering();check(signal);
 return [b.getChannelData(0).subarray(begin-start),b.getChannelData(1).subarray(begin-start)];
}
async function mix(buffer,sound,events,scale,output,signal,preflight){
 const size=1152*256,overlap=576;let tail=null;
 for(let start=0;start<buffer.length;start+=size){
  const end=Math.min(buffer.length,start+size),n=end-start;
  const b=await renderSpan(buffer,sound,events,scale,start,Math.min(buffer.length,end+overlap),signal);
  if(tail){const count=Math.min(tail[0].length,n);for(let c=0;c<2;c++)for(let i=0;i<count;i++){
   const w=Math.sin(.5*Math.PI*(i+1)/count)**2;b[c][i]=tail[c][i]*(1-w)+b[c][i]*w;
  }}
  const l=b[0].subarray(0,n),r=b[1].subarray(0,n);preflight.push(start,l,r);output.push(l,r);tail=b.map(x=>x.slice(n));
  $('status').textContent='A processar no dispositivo… '+Math.round(100*end/buffer.length)+'%';await pause();
 }
}
let preview=null, previewCtx=null, previewNode=null;
function resetPreview(){
 if(previewNode){try{previewNode.stop();}catch{}previewNode=null;}
 if(previewCtx){previewCtx.close().catch(()=>{});previewCtx=null;}
 preview=null;$('ab').hidden=true;
}
$('controls').addEventListener('change',resetPreview);
addEventListener('pagehide',resetPreview);
function sampleRms(a){let n=0;for(const c of a)for(const v of c)n+=v*v;return Math.sqrt(n/(2*a[0].length));}
async function prepareAB(buffer,sound,events,scale,signal){
 const start=Math.max(0,Math.floor((events[0].at-1.4)*rate)),end=Math.min(buffer.length,start+rate*8);
 const orig=[buffer.getChannelData(0).slice(start,end),buffer.getChannelData(buffer.numberOfChannels-1).slice(start,end)];
 const treat=await renderSpan(buffer,sound,events,scale,start,end,signal);
 const target=Math.min(sampleRms(orig),sampleRms(treat),.14);
 if(!(target>0))return;
 preview=[orig,treat].map(pair=>{const gain=target/sampleRms(pair);return pair.map(c=>Float32Array.from(c,(v,i)=>v*gain*Math.min(1,i/360,(c.length-1-i)/360)));});
}
async function listen(i){
 if(!preview)return;if(previewNode)try{previewNode.stop();}catch{}
 previewCtx??=new AudioContext({sampleRate:rate});
 await previewCtx.resume();if(!preview)return;
 const pair=preview[i],b=previewCtx.createBuffer(2,pair[0].length,rate);
 b.copyToChannel(pair[0],0);b.copyToChannel(pair[1],1);
 previewNode=previewCtx.createBufferSource();previewNode.buffer=b;previewNode.connect(previewCtx.destination);previewNode.start();
}
$('listenOriginal').addEventListener('click',()=>listen(0).catch(()=>{}));
$('listenTreated').addEventListener('click',()=>listen(1).catch(()=>{}));
$('listenStop').addEventListener('click',()=>{if(previewNode)try{previewNode.stop();}catch{}});
$('run').addEventListener('click',async()=>{
 if(!access||active)return;closeDownload();resetPreview();const controller=new AbortController(),signal=controller.signal;active=controller;let ctx;
 try{
  const file=$('input').files[0],id=$('instrument').value,preset=$('preset').value,fmt=$('format').value;
  if(!file||!(/\.(wav|mp3)$/i.test(file.name))||file.size<44||file.size>access.bytes)throw Error('Seleciona um WAV ou MP3 dentro do tamanho permitido.');
  if(!ids.includes(id)||!['soft','balanced'].includes(preset))throw Error('Escolhe o instrumento e ativa Suave ou Equilibrado.');
  const meta=metadata($('title').value,$('isrc').value,$('confirmed').checked);
  const baseIsrc=normalizeBaseIsrc($('baseIsrc').value);
  if(!baseIsrc&&!$('baseNone').checked)throw Error('Indica o ISRC da fonte ou confirma que a fonte não tem código conhecido.');
  $('controls').disabled=true;$('cancel').hidden=false;$('status').textContent='A ler o ficheiro local…';
  await preflight(file,access,signal);check(signal);
  ctx=new AudioContext({sampleRate:rate});
  const raw=await file.arrayBuffer(),inputHash=await checksum(raw);check(signal);const buffer=await ctx.decodeAudioData(raw);check(signal);
  if(buffer.duration<1||buffer.duration>access.seconds+.001||buffer.sampleRate!==rate||![1,2].includes(buffer.numberOfChannels))throw Error('Formato, canais ou duração fora dos limites.');
  $('status').textContent='A analisar ataques e notas locais…';
  const sound=await loadSound(ctx,id,signal);const {mono,peak}=preanalyse(buffer);const events=await analysis(mono,signal,sound.root===null);check(signal);
  const result=makeOutput(fmt,buffer.length,meta);
  const chosen=matchEvents(buffer,sound,events,preset==='soft');
  if(!chosen.length)throw Error('Sem trechos com pulso, tom e acorde confirmados. Nenhuma camada foi acrescentada.');
  const scale=Math.min(1,.74/(peak+Math.max(...chosen.map(x=>x.v))));
  await prepareAB(buffer,sound,chosen,scale,signal);
  const qc=createPreflight(buffer,scale,chosen);await mix(buffer,sound,chosen,scale,result,signal,qc);check(signal);
  const quality=qc.finish();const n=chosen.length;
  // No automatic reuse: with clearly audible changes, an existing code is held for this new edit.
  if((quality.relativeChangeDb>=-31||quality.strongestWindowChangeDb>=-22)&&baseIsrc===meta.isrc)throw Error('Mudança material detetada. Revê o ISRC; não reutilizes automaticamente o código da fonte.');
  const blob=result.finish();const hash=await checksum(await blob.arrayBuffer());check(signal);
  const entry={date:new Date().toISOString(),intensity:preset,isrc:meta.isrc,inputHash,hash,sampleHash:sound.sha256,licensedSource:sound.source,license:sound.license,format:fmt,events:n,relativeChangeDb:quality.relativeChangeDb,strongestWindowChangeDb:quality.strongestWindowChangeDb};
  if(await inspectHistory(entry))throw Error('O ISRC já está guardado para outra mistura neste navegador. Revê o identificador.');
  await saveHistory(entry);check(signal);
  $('hash').textContent='SHA-256: '+hash;
  url=URL.createObjectURL(blob);$('download').href=url;$('download').download=meta.filename+'.'+fmt;
  $('download').hidden=false;$('ab').hidden=!preview;$('status').textContent='Ficheiro pronto · '+n+' intervenções discretas. Nada foi enviado. '+quality.warnings.join(' ');
 }catch(e){$('status').textContent=e.name==='AbortError'?'Processamento cancelado.':e.message||'Falhou o processamento neste dispositivo.';}
 finally{if(ctx)await ctx.close().catch(()=>{});active=null;$('cancel').hidden=true;$('controls').disabled=!access;}
});
fetchAccess().then(a=>{access=a;$('access').textContent='Limite desta conta: '+(a.seconds/60)+' minutos e '+(a.bytes/1e6)+' MB.';$('controls').disabled=false;})
.catch(e=>{$('access').textContent=e.message;});
