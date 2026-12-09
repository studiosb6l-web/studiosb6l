(() => {
 'use strict';
 const cache=new WeakMap(),small32=32767;
 const trans=s=>globalThis.stemT?.(s)??s;
 const q16=v=>Math.round(v*small32);
 const range=(s)=>s.trimEnabled?trimCandidate(s):[0,s.length];
 const bits=s=>s.pcmBits===16?16:24;
 const rateSuffix=r=>r===44100?'44k1kHz':'48kHz';
 const frameBytes=s=>bits(s)===16?4:6;
 const suffix=s=>bits(s)+'bit-'+rateSuffix(s.rate);
 function trimCandidate(s){
  if(cache.has(s))return cache.get(s);
  // Only digitally silent edge frames, not quiet musical fades. Check both
  // channels of every approved stem so no independent content is removed.
  const scan=Math.min(Math.floor(s.length/2),s.rate*8), threshold=Math.round(s.rate*.25);
  const stems=s.stems.map(r=>[r.data,r.right||r.data,level(r,0)*s.gain*Q,level(r,1)*s.gain*Q]);
  const active=i=>stems.some(([l,r,gl,gr])=>Math.round(l[i]*gl)!==0||Math.round(r[i]*gr)!==0);
  let l=0,r=s.length,z=scan;
  for(;l<scan&&!active(l);l++){}
  for(;r>s.length-z&&!active(r-1);r--){}
  if(l<threshold)l=0;
  if(s.length-r<threshold)r=s.length;
  if(l>=r){l=0;r=s.length;}
  const pair=[l,r];cache.set(s,pair);return pair;
 }
 function pcm16Header(rate){
  const b=new ArrayBuffer(44),v=new DataView(b);const s=(o,t)=>[...t].forEach((ch,j)=>v.setUint8(o+j,ch.charCodeAt(0)));
  s(0,'RIFF');v.setUint32(4,36,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);s(36,'data');
  return b;
 }
 function pcm16Chunk(rec,{windowOf},a,b,pagedInputs=null){
  const s=rec.snapshot,n=b-a,residue=rec.kind==='review'&&rec.ref===s.stems[0],pair=rec.kind==='source'&&rec.index===1,rest=rec.kind==='source'&&rec.index===6;
  const need=residue||pair||rest;
  const sum=need?[new Int32Array(n),new Int32Array(n)]:null;
  const add=d=>{for(let ch=0;ch<2;ch++)for(let i=0;i<n;i++)sum[ch][i]+=q16(d[ch][i]);};
  if(residue){
   for(const r of s.stems.slice(1))add(approvedStem(r,s.gain,a,b));
  }else if(pair||rest){
   if(pagedInputs)add(pagedInputs);
   else{
    const indexes=pair?[0]:[0,2,3,4,5];
    for(const index of indexes)add(windowOf({...rec,index,bleed:rest?'off':rec.bleed},a,b));
   }
  }
  const bytes=new Uint8Array(n*4),v=new DataView(bytes.buffer);
  const data=need?null:pagedInputs||windowOf(rec,a,b);
  for(let i=0,k=0;i<n;i++)for(let ch=0;ch<2;ch++,k+=2){
    const v16=need?q16(s.master[ch][a+i])-sum[ch][i]:q16(data[ch][i]);
    if(v16< -32768||v16>32767)throw Error(trans('A versão a 16 bits excede a margem de pico.'));
    v.setInt16(k,v16,true);
  }
  return bytes;
 }
 async function pcm16Paged(rec,helpers,a,b){
  const needed=rec.index===1?[0]:rec.index===6?[0,2,3,4,5]:null;
  if(!needed)return pcm16Chunk(rec,helpers,a,b,await helpers.windowOf(rec,a,b));
  const n=b-a,sum=[new Int32Array(n),new Int32Array(n)];
  for(const index of needed){
   const data=await helpers.windowOf({...rec,index,bleed:'off'},a,b);
   for(let ch=0;ch<2;ch++)for(let i=0;i<n;i++)sum[ch][i]+=q16(data[ch][i]);
  }
  const bytes=new Uint8Array(n*4),v=new DataView(bytes.buffer),s=rec.snapshot;
  for(let i=0,k=0;i<n;i++)for(let ch=0;ch<2;ch++,k+=2){
   const v16=q16(s.master[ch][a+i])-sum[ch][i];
   if(v16< -32768||v16>32767)throw Error(trans('A versão a 16 bits excede a margem de pico.'));
   v.setInt16(k,v16,true);
  }
  return bytes;
 }
 async function pagedWav(rec,helpers){
  const s=rec.snapshot,[a,b]=range(s),legacy=bits(s)===16,n=b-a;
  const head=legacy?pcm16Header(s.rate):wav([new Float32Array(0),new Float32Array(0)],s.rate);
  const signal=rec.state.exportController?.signal,parts=[];
  const step=s.rate*12;
  for(let j=a;j<b;j+=step){
   signal?.throwIfAborted();
   const end=Math.min(b,j+step);
   // Build WAV from network Blobs for PCM24; do not copy all inferred data
   // through JS typed arrays. PCM16 exact residual uses bounded buffers.
   parts.push(legacy?await pcm16Paged(rec,helpers,j,end):await helpers.pagedChunk(rec,j,end,signal,true));
  }
  return helpers.softwareWav(head,parts,n*(legacy?4:6),s.exportInfo||s.sourceInfo);
 }
 function chunksFor(rec,helpers,s=rec.snapshot,force24=false){
  const [a,b]=range(s),legacy=!force24&&bits(s)===16,bytes=legacy?4:6;
  const nativeHead=wav([new Float32Array(0),new Float32Array(0)],s.rate);
  const pcmHead=legacy?pcm16Header(s.rate):nativeHead;
  const n=b-a, parts=[];
  for(let j=a;j<b;j+=s.rate*4){
   const end=Math.min(b,j+s.rate*4);
   if(legacy){parts.push(pcm16Chunk(rec,helpers,j,end));continue;}
   // Ordinary inferred WAV already contains interleaved integer PCM24.
   if(rec.kind==='source'&&!(rec.index<2&&rec.bleed&&rec.bleed!=='off')){
    parts.push(rec.state.data.subarray((rec.index*s.length+j)*6,(rec.index*s.length+end)*6));continue;
   }
   const rendered=wav(helpers.windowOf(rec,j,end),s.rate);
   parts.push(new Uint8Array(rendered,44));
  }
  return helpers.softwareWav(pcmHead,parts,n*bytes,s.exportInfo||s.sourceInfo);
 }
 // The large ZIP path sends one small frame range at a time to disk.
 // WAV stride, trim, metadata, quantization and residuals match the WAV download.
 function wavStream(rec,helpers){
  const s=rec.snapshot,[a,b]=range(s),legacy=bits(s)===16,n=(b-a)*frameBytes(s);
  const head=legacy?pcm16Header(s.rate):wav([new Float32Array(0),new Float32Array(0)],s.rate);
  const [header,list]=helpers.wavLayout(head,n,s.exportInfo||s.sourceInfo);
  const paged=rec.kind==='source'&&(rec.state.resultKey||rec.state.localResult);
  const signal=rec.state?.exportController?.signal;
  return {size:header.byteLength+n+list.byteLength,async *chunks(){
   yield header;
   const step=s.rate*2;
   for(let j=a;j<b;j+=step){
    signal?.throwIfAborted();
    const end=Math.min(b,j+step);
    if(paged)yield legacy?await pcm16Paged(rec,helpers,j,end):await helpers.pagedChunk(rec,j,end,signal);
    else if(legacy)yield pcm16Chunk(rec,helpers,j,end);
    else if(rec.kind==='source'&&!(rec.index<2&&rec.bleed&&rec.bleed!=='off')){
     yield rec.state.data.subarray((rec.index*s.length+j)*6,(rec.index*s.length+end)*6);
    }else yield new Uint8Array(wav(helpers.windowOf(rec,j,end),s.rate),44);
   }
   yield list;
  }};
 }
 function mount(){
  const panel=document.createElement('label');
  panel.className='estimate';panel.id='exportTrimControl';
  const input=document.createElement('input');input.type='checkbox';input.id='exportTrim';
  const txt=document.createElement('span');txt.textContent=' '+trans('Aparar apenas silêncio digital no início e no fim');
  const help=document.createElement('p');help.id='exportTrimHelp';input.setAttribute('aria-describedby',help.id);panel.append(input,txt,help);
  const before=$('deliveryTracks').closest('.dgrid')||$('deliveryTracks').parentElement;
  before.before(panel);
  const status=()=>{
   const state=packageVersion,s=state?.snapshot;
   if(!s){input.disabled=true;return;}
   const [a,b]=trimCandidate(s);const left=a/s.rate,right=(s.length-b)/s.rate;
   input.disabled=!(a||b<s.length)||exporting||Boolean(document.getElementById('zipSummary')?.open);
   input.checked=Boolean(s.trimEnabled);
   help.textContent=(a||b<s.length)?trans('Silêncio de borda detetado:')+' '+left.toFixed(2)+' s + '+right.toFixed(2)+' s. '+trans('Todos os ficheiros usam o mesmo intervalo.') : trans('Sem silêncio digital de borda significativo. Entradas e caudas musicais ficam intactas.');
  };
  input.onchange=()=>{if(!active()||exporting)return;stop();packageVersion.snapshot.trimEnabled=input.checked;renderSelection();status();};
  new MutationObserver(status).observe($('delivery'),{attributes:true,attributeFilter:['hidden']});
  $('advance').addEventListener('click',status);
  document.getElementById('zipSummary')?.addEventListener('close',status);
  status();
 }
 globalThis.B6LFormats={
  mount,trimCandidate,range,suffix,wavStream,
  byteEstimate(s){const [a,b]=range(s);let metadata=92;for(const value of Object.values(s.exportInfo||s.sourceInfo||{}))metadata+=12+new TextEncoder().encode(String(value)).byteLength;return (b-a)*frameBytes(s)+metadata;},
  wav(rec,helpers){return rec.kind==='source'&&(rec.state.resultKey||rec.state.localResult)?pagedWav(rec,helpers):chunksFor(rec,helpers);},
  masterForMP3(s,softwareWav){return chunksFor({kind:'master',snapshot:s},{softwareWav,windowOf:(r,a,b)=>r.snapshot.master.map(ch=>ch.subarray(a,b))},s,true);}
 };
})();
