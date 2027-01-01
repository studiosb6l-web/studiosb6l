const extracted=[
 ['voice','Só voz','VOCAL'],['instrumental','Só instrumental','INSTRUMENTAL'],
 ['drums','Bateria / percussão','DRUMS'],['bass','Baixo','BASS'],['guitar','Guitarra','GUITAR'],
 ['piano','Piano · experimental','PIANO'],['other','Outros instrumentos','OTHER']
];
const tDelivery=(pt,vars={})=>(globalThis.stemT?.(pt)??pt).replace(/\{(\w+)\}/g,(_,k)=>String(vars[k]??'{'+k+'}'));
const D24=(bytes,o)=>bytes[o]+(bytes[o+1]<<8)+(bytes[o+2]<<24>>8);
const LENGTHS=[5,8,12];

const masterCeiling=Math.floor(.7943*Q);
let completedOperation=null,completedVersion=null;
let packageVersion=null,selected=new Set(),sections={},delStatus='',exporting=false;
let compareAudition=null, pendingDownload=null, auditionRequest=null, stagedZip=null;
const resultPath=key=>'/api/stems/result/'+encodeURIComponent(key);
const browserOnly=()=>globalThis.B6L_BROWSER_ONLY!==false;
const localMp3Ready=()=>!browserOnly()||typeof globalThis.B6LLocalMp3?.encode==='function';
const modelReady=state=>!!(state?.data||state?.resultKey||state?.localResult);
const chunkedSource=state=>!!(state?.resultKey||state?.localResult);
const zipLargeNotice='ZIP demasiado grande para este navegador. Descarrega as faixas individualmente.';
const mp3LocalNotice='MP3 indisponível neste navegador sem enviar áudio. O WAV continua disponível.';
function releaseResult(state,key=state?.resultKey){
 if(browserOnly()||!key)return;
 void fetch(resultPath(key)+'/release',{method:'POST',headers:{'X-Studio-Operation':state.snapshot.operation},keepalive:true}).catch(()=>{});
}
window.addEventListener('pagehide',e=>{if(!e.persisted)releaseResult(packageVersion);});
window.addEventListener('b6l-invalidate',()=>{
 if(packageVersion){
  const stale=packageVersion;
  stale.controller?.abort();stale.exportController?.abort();releaseResult(stale);
  stale.localResult?.dispose?.();stale.localResult=null;packageVersion=null;pendingDownload=null;
  stop();if(zipDialog.open)zipDialog.close();
  pendingZipLink.hidden=true;
  $('deliveryTracks').replaceChildren();stale.data=null;stale.envelopes=null;
 }
});
const active=()=>Boolean(packageVersion&&packageVersion.snapshot===approved&&!settingsDirty);
const rateName=rate=>rate===44100?'44,1':'48';
const rateSuffix=rate=>rate===44100?'44k1kHz':'48kHz';
const ascii=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,72).replace(/-+$/g,'').toUpperCase();
const trackBase=snapshot=>ascii((snapshot.title??'').replace(/\.[^.]{1,6}$/,''))||'FAIXA';
const sourceBytes=(state,i)=>state.data.subarray(i*state.snapshot.length*6,(i+1)*state.snapshot.length*6);

// Low-energy attenuation is optional and complementary. In frames where one
// estimate is much quieter than the other, ease it down by at most 3 dB and
// transfer the exact integer delta to the other estimate. Neither the master
// nor the independent extracted/approved stems are changed.
function bleedEnvelope(state,target){
 state.envelopes??={};
 if(state.envelopes[target])return state.envelopes[target];
 const step=Math.round(state.snapshot.rate*.045),total=state.snapshot.length;
 const v=sourceBytes(state,0),m=sourceBytes(state,1);
 const selectedTrack=target==='voice'?v:m,complement=target==='voice'?m:v;
 const raw=new Float32Array(Math.ceil(total/step));
 for(let b=0;b<raw.length;b++){
  const start=b*step,end=Math.min(total,start+step);
  let e=0,other=0,points=0;
  for(let f=start;f<end;f+=4){const o=6*f,l=D24(selectedTrack,o),r=D24(selectedTrack,o+3),cl=D24(complement,o),cr=D24(complement,o+3);
   e+=l*l+r*r;other+=cl*cl+cr*cr;points+=2;
  }
  const rel=Math.sqrt(e/Math.max(1,other));
  if(other>points*(Q*.004)**2&&rel<.30)raw[b]=.29*Math.min(1,Math.max(0,(.30-rel)/.21));
 }
 const sm=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i++)sm[i]=(raw[Math.max(0,i-1)]+2*raw[i]+raw[Math.min(raw.length-1,i+1)])/4;
 return state.envelopes[target]={step,values:sm};
}
function bleedPcm(state,index,start,end,target){
 const v=sourceBytes(state,0),m=sourceBytes(state,1),{step,values}=bleedEnvelope(state,target);
 const first=target==='voice'?v:m,second=target==='voice'?m:v,rewriteFirst=(target==='voice'?index===0:index===1);
 const out=new Uint8Array((end-start)*6);let wr=0;
 for(let f=start;f<end;f++){
  const unit=Math.max(0,f/step-.5),bucket=Math.floor(unit),frac=unit-bucket;
  const aa=values[Math.min(bucket,values.length-1)],bb=values[Math.min(bucket+1,values.length-1)],ratio=aa+(bb-aa)*frac;
  for(let c=0;c<2;c++){
   const o=f*6+c*3,a=D24(first,o),b=D24(second,o),want=Math.round(a*ratio);
   // Limit movement toward the complementary signal's headroom. It never
   // creates a new peak beyond the original pair's observed sample range
   // or the separator's ceiling, whichever is larger for this sample.
   const cap=Math.max(masterCeiling,Math.abs(a),Math.abs(b));
   const delta=Math.min(Math.max(want,-cap-b),cap-b);
   const p=rewriteFirst?a-delta:b+delta;
   out[wr++]=p;out[wr++]=p>>8;out[wr++]=p>>16;
  }
 }
 return out;
}
const isAttenuated=r=>r.kind==='source'&&r.index<2&&r.bleed&&r.bleed!=='off';
async function pagedChunk(r,start,end,signal,blob=false){
 const state=r.state;
 if(state.localResult){
  const bytes=await state.localResult.chunk(r.index,start,end,{signal});
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==(end-start)*6)throw Error(tDelivery('A resposta não está alinhada com o master.'));
  return blob?new Blob([bytes],{type:'application/octet-stream'}):bytes;
 }
 if(browserOnly())throw Error(tDelivery('Não há dados de separação locais.'));
 const range=new URLSearchParams({index:r.index,start,end,bleed:'off'});
 const response=await fetch(resultPath(state.resultKey)+'?'+range,{signal,headers:{'X-Studio-Operation':state.snapshot.operation}});
 if(!response.ok){void response.body?.cancel().catch(()=>{});throw Error(tDelivery('Não foi possível carregar o trecho separado. Confirma a revisão novamente se o problema persistir.'));}
 const bytes=blob?await response.blob():new Uint8Array(await response.arrayBuffer());
 if((blob?bytes.size:bytes.byteLength)!==(end-start)*6)throw Error(tDelivery('A resposta não está alinhada com o master.'));
 return bytes;
}
function windowOf(r,start,end,signal){
 if(r.kind==='source'&&chunkedSource(r.state))return pagedChunk(r,start,end,signal||r.state.exportController?.signal).then(bytes=>[unpack24(bytes,0,end-start,0),unpack24(bytes,0,end-start,1)]);
 if(r.kind==='source'){
  const shifted=isAttenuated(r),bytes=shifted?bleedPcm(r.state,r.index,start,end,r.bleed):sourceBytes(r.state,r.index);
  const offset=shifted?0:start*6;
  return [unpack24(bytes,offset,end-start,0),unpack24(bytes,offset,end-start,1)];
 }
 return r.kind==='review'?approvedStem(r.ref,r.snapshot.gain,start,end):r.snapshot.master.map(ch=>ch.subarray(start,end));
}
function softwareWav(riffHeader,pcm,n,sourceInfo={},layoutOnly=false,masterMetadata=false){
 const header=riffHeader.slice(0,44),enc=new TextEncoder(),v=new DataView(header);
 const brand='WWW.STUDIOSB6L.COM',items=[['ISFT',brand]];
 for(const k of ['INAM','IART','ICOP','ICRD','IGNR',...(masterMetadata?['IPUB']:[])])if(sourceInfo[k])items.push([k,sourceInfo[k]]);
 const includeSource=!masterMetadata||sourceInfo.includeWavSourceComment===true;
 const sourceSoftware=includeSource&&sourceInfo.ISFT&&sourceInfo.ISFT!==brand?'Software da fonte: '+sourceInfo.ISFT:'';
 const note=[includeSource?sourceInfo.ICMT:'',sourceSoftware,sourceInfo.exportNote].filter(Boolean).join(' | ');if(note)items.push(['ICMT',note]);
 const parts=items.map(([k,s])=>[k,enc.encode(s+'\0')]);let size=12;
 for(const [,bytes] of parts)size+=8+bytes.length+(bytes.length%2);
 const list=new Uint8Array(size),w=new DataView(list.buffer);list.set(enc.encode('LIST'),0);w.setUint32(4,size-8,true);list.set(enc.encode('INFO'),8);let o=12;
 for(const [k,bytes] of parts){list.set(enc.encode(k),o);w.setUint32(o+4,bytes.length,true);list.set(bytes,o+8);o+=8+bytes.length+(bytes.length%2);}
 const isrc=String(sourceInfo.TSRC||'').trim().toUpperCase().replace(/^ISRC:\s*/,'').replace(/[-\s]/g,'');
 let metadata=list;
 if(masterMetadata&&/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc)){
  const body=enc.encode('<ebucore:ebuCoreMain xmlns:ebucore="urn:ebu:metadata-schema:ebuCore_2012" xmlns:dc="http://purl.org/dc/elements/1.1/"><ebucore:coreMetadata><ebucore:identifier formatLabel="ISRC"><dc:identifier>ISRC:'+isrc+'</dc:identifier></ebucore:identifier></ebucore:coreMetadata></ebucore:ebuCoreMain>');
  metadata=new Uint8Array(size+8+body.length+(body.length%2));metadata.set(list);
  metadata.set(enc.encode('axml'),size);new DataView(metadata.buffer).setUint32(size+4,body.length,true);metadata.set(body,size+8);
 }
 v.setUint32(4,36+n+metadata.length,true);v.setUint32(40,n,true);
 if(layoutOnly)return [new Uint8Array(header),metadata];
 return new Blob([header,...(Array.isArray(pcm)?pcm:[pcm]),metadata],{type:'audio/wav'});
}
const wavLayout=(header,n,sourceInfo,masterMetadata=false)=>softwareWav(header,null,n,sourceInfo,true,masterMetadata);

function wavOptions(record){
 const masterMetadata=record.id==='master'&&record.kind==='master';
 return {
  windowOf,pagedChunk,
  softwareWav:(header,pcm,n,info)=>softwareWav(header,pcm,n,info,false,masterMetadata),
  wavLayout:(header,n,info)=>wavLayout(header,n,info,masterMetadata)
 };
}
function asWav(record){return B6LFormats.wav(record,wavOptions(record));}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')+'.'+Math.floor(t*10)%10;
const compareLength=()=>Number($('compareLength').value)||8;
const compareIds=[['cmpMaster','master'],['cmpVoice','voice'],['cmpInstrumental','instrumental']];
function compareUi(id=null){
 for(const [button,track] of compareIds)$(button).setAttribute('aria-pressed',String(track===id));
}
function rangeUI(){
 const m=packageVersion?.snapshot;if(!m)return;
 const start=Number($('seek').value||0);$('compareTime').textContent=fmt(start)+' – '+fmt(Math.min(start+compareLength(),m.length/m.rate));
}
async function sample(r,compare=false){
 if(!active()||!r?.ready)return;
 const s=r.snapshot,a=Math.round(Number($('seek').value)*s.rate),b=Math.min(a+compareLength()*s.rate,s.length);
 let start=a;
 if(compare&&$('compareKeepPosition').checked&&compareAudition&&compareAudition.node===source&&compareAudition.id!==r.id&&compareAudition.a===a&&compareAudition.b===b){
  start=Math.min(b,compareAudition.start+Math.max(0,Math.floor((ctxAudio().currentTime-compareAudition.clock)*s.rate)));
 }
 if(b-start<Math.ceil(.08*s.rate))start=a;
 if(b<=start)return;
 const version=packageVersion;
 auditionRequest?.abort();
 const request=new AbortController();auditionRequest=request;
 $('stopPreview').disabled=false;
 try{
  // Unlock from the click itself; native mobile browsers need the gesture.
  void ctxAudio().resume().catch(()=>{});
  const data=windowOf(r,start,b,request.signal);
  const channels=data instanceof Promise?await data:data;
  if(request.signal.aborted||auditionRequest!==request||!active()||version!==packageVersion)return;
  audition(channels,s.rate);
 }catch(e){if(!request.signal.aborted&&auditionRequest===request){stop();$('separationStatus').textContent=e.message;}return;}
 auditionRequest=null;
 compareAudition=compare?{id:r.id,node:source,a,b,start,clock:ctxAudio().currentTime}:null;
 compareUi(compare?r.id:null);
 $('stopPreview').disabled=false;
 if(source)source.onended=e=>{if(e.target===source){compareAudition=null;compareUi();$('stopPreview').disabled=true;}};
}
function stop(){auditionRequest?.abort();auditionRequest=null;if(source){try{source.stop()}catch{};source=null;}compareAudition=null;compareUi();$('stopPreview').disabled=true;}
function back(){stop();$('delivery').hidden=true;$('review').hidden=false;window.scrollTo(0,0);$('advance').focus();}
$('back').onclick=()=>{back();window.dispatchEvent(new Event('b6l-mesa-view-changed'));};
const compareControls=$('seek').parentElement;
const mk=(tag,id=null,text=null)=>{const a=document.createElement(tag);if(id)a.id=id;if(text)a.textContent=tDelivery(text);return a;};
const exportMetadata=mk('details','exportMetadata'),metadataSummary=mk('summary',null,'Metadados da exportação');
exportMetadata.className='export-metadata';
const metadataForm=mk('form','metadataForm'),metadataGrid=mk('div');metadataGrid.className='metadata-grid';
const editableFields=[['INAM','Título da faixa',200],['IART','Artista',200],['IPUB','Editora (Label)',200],['TSRC','ISRC (WAV)',26],['IGNR','Género',100],['exportNote','Nota para a exportação',500]];
const metadataInputs=new Map();
for(const [key,title,max] of editableFields){
 const field=mk(key==='exportNote'?'textarea':'input','metadata-'+key),label=mk('label',null,title);
 field.maxLength=max;label.htmlFor=field.id;if(key==='exportNote'){field.rows=3;label.className='metadata-note';}
 else field.type='text';
 label.append(field);metadataGrid.append(label);metadataInputs.set(key,field);
}
const sourceComment=mk('input','metadata-include-wav-source'),sourceLabel=mk('label');
sourceComment.type='checkbox';sourceLabel.htmlFor=sourceComment.id;
sourceLabel.append(sourceComment,document.createTextNode(' '+tDelivery('Incluir comentário e software da fonte no WAV')));
const metadataHelp=mk('p',null,'Por defeito, o comentário do WAV master contém apenas a nota que escreveres. Esta opção não altera os stems, o MP3 ou o original.');
const provenanceNotice=mk('p','delivery-provenance-notice','Antes de submeter, declara a origem e o uso de IA conforme o formulário da distribuidora. Guarda o original como comprovativo.');
const metadataButtons=mk('div');metadataButtons.className='metadata-buttons';
const metadataClear=mk('button','metadataClear','Limpar campos editáveis'),metadataSave=mk('button','metadataSave','Aplicar aos ficheiros');
metadataClear.type='button';metadataSave.type='submit';metadataSave.className='primary';
const metadataStatus=mk('p','metadataStatus');metadataStatus.setAttribute('role','status');
metadataButtons.append(metadataClear,metadataSave);metadataForm.append(metadataGrid,sourceLabel,metadataHelp,metadataButtons,metadataStatus);
exportMetadata.append(metadataSummary,metadataForm);$('deliveryTracks').closest('.dgrid').before(provenanceNotice,exportMetadata);
const cleanedMetadata=(value,max)=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
function resetMetadata(s){
 const info=s.exportInfo||s.sourceInfo||{};
 for(const [key] of editableFields)metadataInputs.get(key).value=info[key]||'';
 sourceComment.checked=info.includeWavSourceComment===true;
 metadataStatus.textContent='';
}
metadataClear.onclick=()=>{
 if(!active()||exporting)return;
 for(const field of metadataInputs.values())field.value='';
 sourceComment.checked=false;
 metadataStatus.textContent=tDelivery('Campos vazios. Carrega em Aplicar aos ficheiros para guardar.');
};
metadataForm.onsubmit=e=>{
 e.preventDefault();if(!active()||exporting)return;
 const s=packageVersion.snapshot,overrides={};
 for(const [key,,max] of editableFields)overrides[key]=cleanedMetadata(metadataInputs.get(key).value,max);
 const rawIsrc=overrides.TSRC;
 overrides.TSRC=rawIsrc.toUpperCase().replace(/^ISRC:\s*/,'').replace(/[-\s]/g,'');
 if(rawIsrc&&!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(overrides.TSRC)){
  metadataStatus.textContent=tDelivery('ISRC inválido. Confirma o código antes de aplicar.');return;
 }
 s.exportInfo={...s.sourceInfo,...overrides,includeWavSourceComment:sourceComment.checked};
 resetMetadata(s);renderSelection();
 metadataStatus.textContent=tDelivery('Metadados atualizados para as próximas descargas.');
};
const compareDuration=mk('label',null,'Duração da comparação');
const lengthSelect=mk('select','compareLength');lengthSelect.setAttribute('aria-label',tDelivery('Duração da comparação'));
for(const n of LENGTHS){const o=mk('option',null,n+' s');o.value=String(n);lengthSelect.append(o);}
lengthSelect.value='8';compareDuration.append(lengthSelect);
const keep=mk('label',null,'Manter posição ao alternar'),keepBox=mk('input','compareKeepPosition');keepBox.type='checkbox';keepBox.checked=true;keep.prepend(keepBox);
const compareExtras=mk('div','compareExtras');compareExtras.style.cssText='display:flex;flex-wrap:wrap;gap:12px;padding:0 12px 10px';compareExtras.append(compareDuration,keep);
compareControls.after(compareExtras);
$('seek').oninput=()=>{stop();rangeUI();};lengthSelect.onchange=()=>{stop();rangeUI();};
for(const [button,id] of compareIds)$(button).onclick=()=>sample(makeFiles().find(r=>r.id===id),true);
compareUi();
const bleedPanel=mk('div','bleedPanel'),bleedLabel=mk('label',null,'Atenuação de resíduos (opcional)'),bleedSelect=mk('select','bleedMode');
bleedPanel.className='estimate';bleedLabel.htmlFor=bleedSelect.id;
for(const [v,n] of [['off','Sem atenuação'],['voice','Atenuar na voz'],['instrumental','Atenuar no instrumental']]){const o=mk('option',null,n);o.value=v;bleedSelect.append(o);}
const bleedDesc=mk('p',null,'Atenuação leve nas passagens de baixa energia; pode afetar detalhes. A outra faixa compensa para manter a soma do master.');
const pagedBleedNote=mk('p',null,'Em faixas longas, a reprodução e a exportação carregam por trechos; a atenuação de resíduos não está disponível.');
bleedPanel.append(bleedLabel,bleedSelect,bleedDesc,pagedBleedNote);compareExtras.closest('.comparison').after(bleedPanel);
bleedSelect.onchange=()=>{
 if(!active()||!packageVersion.data||packageVersion.resultKey)return;
 stop();packageVersion.bleed=bleedSelect.value;
 renderSelection();
};
const zipDialog=mk('dialog','zipSummary'),dialogTitle=mk('h2','zipSummaryTitle','Confirmar descarga'),dialogAmount=mk('p','zipSummaryAmount'),dialogDetail=mk('p','zipSummaryDetail'),dialogWarn=mk('p','zipSummaryWarning','Este pacote é grande. Em telemóvel, recomenda-se descarregar menos pistas de cada vez.');
zipDialog.setAttribute('aria-labelledby',dialogTitle.id);
const pendingZipPane=mk('div','localZipActions'),pendingZipLink=mk('a','localZipDownload'),deleteZip=mk('button','localZipClear');
deleteZip.type='button';pendingZipPane.hidden=true;
const localZipReady='ZIP pronto. Descarrega-o e só depois apaga a cópia temporária.';
const localZipClear='Apagar cópia temporária';
const localZipPending='Apaga a cópia temporária do ZIP anterior antes de preparar outro.';
function setStagedZip(item,filename){
 stagedZip=item;
 pendingZipLink.href=item.url;pendingZipLink.download=filename;pendingZipLink.hidden=false;
 pendingZipLink.textContent=tDelivery('Descarregar ZIP');
 deleteZip.textContent=tDelivery(localZipClear);
 pendingZipPane.hidden=false;
}
deleteZip.onclick=async()=>{
 if(!stagedZip||!window.confirm(tDelivery('Confirma que a descarga do ZIP terminou antes de apagar a cópia temporária.')))return;
 deleteZip.disabled=true;
 try{
  await stagedZip.discard();stagedZip=null;pendingZipPane.hidden=true;pendingZipLink.removeAttribute('href');
 }catch{$('selectionInfo').textContent=tDelivery('Não foi possível apagar a cópia temporária.');}
 finally{deleteZip.disabled=false;}
};
pendingZipPane.className='local-zip-actions';
pendingZipPane.append(pendingZipLink,deleteZip);
const cancelZip=mk('button','zipCancel','Cancelar'),saveZip=mk('button','zipSave','Guardar ZIP');saveZip.type=cancelZip.type='button';saveZip.className='primary';
const dialogButtons=mk('div');dialogButtons.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:8px';dialogButtons.append(cancelZip,saveZip);
zipDialog.append(dialogTitle,dialogAmount,dialogDetail,dialogWarn,dialogButtons);$('delivery').append(zipDialog,pendingZipPane);
cancelZip.onclick=()=>zipDialog.close();
zipDialog.addEventListener('close',()=>{pendingDownload=null;});
saveZip.onclick=()=>{
 const offer=pendingDownload;
 if(!offer||offer.version!==packageVersion||!active()){zipDialog.close();return;}
 pendingDownload=null;zipDialog.close();
 // The picker must be invoked synchronously in this confirmation gesture.
 let pickHandle=null;
 if(browserOnly()&&B6LZip.mustStream(offer.rows)){
  try{if(B6LZip.canSaveLocal())pickHandle=B6LZip.pick(offer.filename);}catch(e){if(!B6LZip.canStageLocal()){$('selectionInfo').textContent=tDelivery(zipLargeNotice);return;}}
 }
 exportRows(offer.rows,offer.filename,pickHandle);
};
function record(state,id,name,type,group,extra={}){
 const m=state.snapshot,dir={master:'Master',alternates:'Voz_e_Instrumental',extracted:'Stems_Extraidos',revised:'Pistas_Aprovadas'}[group];
 return {id,name,group,snapshot:m,path:dir+'/'+trackBase(m)+'_'+type+'_24bit-'+rateSuffix(m.rate)+'.wav',...extra};
}
$('advance').onclick=()=>{
 if(!approved||settingsDirty)return;
 stop();
 if(packageVersion?.snapshot!==approved){
  approved.title=approved.sourceInfo?.INAM||$('audio').files[0]?.name||'FAIXA';
  packageVersion={snapshot:approved,data:null,busy:false,bleed:'off'};resetMetadata(approved);selected=new Set(['master']);sections={};$('seek').value=0;
  delStatus=approved.requiresFreshDelivery?'Nova versão confirmada. Separa novamente para desbloquear as descargas desta versão.':approved.rev>1?'Nova versão confirmada. Separa de novo para obter as estimativas desta versão.':'As pistas aprovadas já estão disponíveis. Corre a separação para obter a voz e o instrumental.';
 }
 $('approvedName').textContent=$('audio').files[0]?.name||tDelivery('Áudio aprovado');
 $('approvedInfo').textContent='Versão '+approved.rev+' · '+(approved.length/approved.rate).toFixed(2)+' s · estéreo 24 bits / '+rateName(approved.rate)+' kHz · '+approved.stems.length+' pistas'+(approved.eqBands?.length?' · EQ aplicado':' · Sem alterações de EQ');
 renderEQSummary($('eqDeliverySummary'),approved);$('seek').max=Math.max(0,Math.floor((approved.length/approved.rate-.1)*10)/10);rangeUI();
 $('review').hidden=true;$('delivery').hidden=false;window.scrollTo(0,0);renderDelivery();$('deliveryTitle').focus();window.dispatchEvent(new Event('b6l-mesa-view-changed'));
};
function makeFiles(){
 const state=packageVersion,m=state.snapshot;
 return [record(state,'master','Master · WAV','MASTER','master',{kind:'master',ready:true}),
 record(state,'master-mp3','Master · MP3 320 kbps','MASTER','master',{kind:'master',format:'mp3',ready:localMp3Ready()}),
 ...extracted.map(([id,name,type],i)=>record(state,id,name,i<2?type+(state.bleed!=='off'?'_ATEN-'+state.bleed.toUpperCase():''):'STEM-EXTRAIDO-'+String(i-1).padStart(2,'0')+'-'+type,i<2?'alternates':'extracted',{kind:'source',state,index:i,bleed:state.bleed,ready:modelReady(state)})),
 ...m.stems.map((r,j)=>record(state,'revised-'+j,r.name,'STEM-APROVADO-'+String(j+1).padStart(2,'0')+'-'+(ascii(r.name)||'PISTA'),'revised',{kind:'review',ref:r,ready:true}))];
}
const rawVocal=state=>record(state,'raw-vocal','Só voz','STEM-EXTRAIDO-00-VOCAL','extracted',{kind:'source',state,index:0,bleed:'off',ready:modelReady(state)});
const spaceLocale=()=>document.documentElement.lang||'pt-PT';
const layoutRecord=r=>{
 const format=r.format??'wav';
 const path=format==='mp3'?'Master/MP3/'+r.path.split('/').pop().replace(/_24bit-[^.]+\.wav$/,'_320kbps.mp3'):r.path.replace(/_24bit-[^.]+\.wav$/,'_'+B6LFormats.suffix(r.snapshot)+'.wav').replace(/^Master\//,'Master/WAV/');
 return {...r,format,path};
};
const fileSizeMb=rows=>rows.length?Math.max(.1,(rows.reduce((b,r)=>{
 const wavBytes=B6LFormats.byteEstimate(r.snapshot);
 const suffix=B6LFormats.suffix(r.snapshot),bits=suffix.startsWith('16bit')?16:24;
 const bytes=r.format==='mp3'?Math.ceil(40000*wavBytes/(2*bits/8*r.snapshot.rate))+3000:wavBytes;
 return b+bytes+(rows.length>1?76+2*r.path.length:0);
 },rows.length>1?22:0))/1e6):0;
const displaySize=n=>Intl.NumberFormat(spaceLocale(),{maximumFractionDigits:n>=10?0:1}).format(n);
function formatCounts(rows){
 const mp3=rows.filter(r=>r.format==='mp3').length;
 return [rows.length>mp3?(rows.length-mp3)+' WAV':'',mp3?mp3+' MP3':''].filter(Boolean).join(' + ');
}
function summaryText(rows){
 if(!rows.length)return tDelivery('Nenhuma faixa selecionada');
 return tDelivery(rows.length>1?'{formats} · ~{size} MB · ZIP':'{formats} · ~{size} MB',{formats:formatCounts(rows),size:displaySize(fileSizeMb(rows))});
}
const quickSpec={
 onlyMasterWav:['Só master · WAV',rows=>rows.filter(r=>r.id==='master'),''],
 onlyMasterMp3:['Só master · MP3 320 kbps',rows=>rows.filter(r=>r.id==='master-mp3'),''],
 onlyVoice: ['Só voz',rows=>rows.filter(r=>r.id==='voice'),''],
 onlyInstrumental:['Só instrumental',rows=>rows.filter(r=>r.id==='instrumental'),''],
 allExtracted:['Todas as pistas extraídas',(rows,state)=>[...(modelReady(state)?[rawVocal(state)]:[]),...rows.filter(r=>r.group==='extracted')],'STEMS-EXTRAIDOS'],
 allReviewed:['Todas as pistas da revisão',rows=>rows.filter(r=>r.group==='revised'),'STEMS-APROVADOS'],
 everything:['Tudo · MP3, WAV e pistas',(rows,state)=>modelReady(state)&&state.bleed!=='off'?[...rows,rawVocal(state)]:rows,'ENTREGA-COMPLETA'],
 downloadSelected:['Descarregar seleção',rows=>rows.filter(r=>selected.has(r.id)),'SELECAO']
};
const wavPreset=mk('button','onlyMasterWav'),mp3Preset=mk('button','onlyMasterMp3');
wavPreset.type=mp3Preset.type='button';
$('onlyVoice').before(wavPreset,mp3Preset);
if(browserOnly()){
 const credits=mk('p');
 const notice=mk('a',null,'Demucs / ONNX Runtime · MIT');notice.href='open-source-notices.txt';notice.target='_blank';notice.rel='noopener';
 credits.append(notice);$('selectionInfo').after(credits);
}
if(browserOnly()&&localMp3Ready()){
 const notices=mk('p',null,'MP3: LAME / lamejs, LGPL. ');
 const src=mk('a',null,'Código-fonte');src.href='local-encoding-lame-source.tar.gz';src.download='lamejs-1.2.1-source.tar.gz';
 const license=mk('a',null,'Licença');license.href='local-encoding-license.txt';license.target='_blank';license.rel='noopener';
 notices.append(src,document.createTextNode(' · '),license);$('selectionInfo').after(notices);
}
window.addEventListener('b6l-export-settings',()=>{if(active())renderSelection();});
function offerFor(id){
 const state=packageVersion;if(!state||(state.snapshot.requiresFreshDelivery&&!modelReady(state)))return [];
 const ready=makeFiles().filter(r=>r.ready);
 if(['allExtracted','everything'].includes(id)&&!modelReady(state))return [];
 return quickSpec[id][1](ready,state).map(layoutRecord);
}
function renderSelection(){
 const ids=offerFor('downloadSelected');
 $('downloadSelected').disabled=!ids.length;
 $('selectionInfo').textContent=packageVersion.snapshot.requiresFreshDelivery&&!modelReady(packageVersion)?tDelivery('Descargas bloqueadas até separar a nova versão.'):summaryText(ids);
 for(const id of Object.keys(quickSpec)){
  const rows=offerFor(id),button=$(id),[title]=quickSpec[id];
  const size=rows.length?summaryText(rows):id==='onlyMasterMp3'&&!localMp3Ready()?tDelivery(mp3LocalNotice):'';
  button.disabled=!rows.length;button.textContent=tDelivery(id==='everything'&&!localMp3Ready()?'Tudo · WAV e pistas':title);
  if(size){const note=mk('small',null,size);note.style.cssText='display:block;margin-top:3px;opacity:.82';button.append(note);}
  button.setAttribute('aria-label',tDelivery(id==='everything'&&!localMp3Ready()?'Tudo · WAV e pistas':title)+(size?' · '+size:''));
 }
}
function renderDelivery(){
 const state=packageVersion,host=$('deliveryTracks');host.replaceChildren();
 const ready=modelReady(state);
 $('runSep').disabled=state.busy||ready;
 $('runSep').textContent=tDelivery(state.busy?'A analisar o master…':ready?'✓ Separação concluída':'Separar voz e instrumentos');
 $('separationStatus').textContent=tDelivery(delStatus);
 bleedPanel.hidden=!ready;
 const paged=chunkedSource(state);
 bleedSelect.disabled=!ready||paged;bleedSelect.value=state.bleed;
 bleedLabel.hidden=bleedSelect.hidden=bleedDesc.hidden=paged;pagedBleedNote.hidden=!paged;
 pagedBleedNote.textContent=tDelivery(state.localResult?'Na separação local, a reprodução e a exportação carregam por trechos; a atenuação de resíduos não está disponível.':'Em faixas longas, a reprodução e a exportação carregam por trechos; a atenuação de resíduos não está disponível.');
 const records=makeFiles(),groups=[['master','Master da revisão'],['alternates','Versões alternativas'],['extracted','Stems extraídos da mistura'],['revised','Pistas aprovadas da revisão']];
 for(const [id,title] of groups){
  let group=el('details','trackgroup'),heading=el('summary','',tDelivery(title));
  group.open=sections[id]??id!=='revised';group.ontoggle=()=>{sections[id]=group.open;};group.append(heading);host.append(group);
  for(const rec of records.filter(r=>r.group===id)){
   let row=el('div','deliveryrow'),box=el('input');box.type='checkbox';box.id='pick-'+rec.id;box.checked=selected.has(rec.id);box.disabled=!rec.ready;
   let lab=el('label','',tDelivery(rec.name));lab.htmlFor=box.id;let b=el('button','quiet',tDelivery(rec.ready?'▷ Ouvir':'Por separar'));b.disabled=!rec.ready;b.setAttribute('aria-label',tDelivery('Ouvir {track}',{track:tDelivery(rec.name)}));box.onchange=()=>{box.checked?selected.add(rec.id):selected.delete(rec.id);renderSelection();};
   // Rebuild descriptor on each click so a newly selected attenuation option
   // is reflected in the two alternative tracks without changing other rows.
   b.onclick=()=>{const current=makeFiles().find(f=>f.id===rec.id);if(current)sample(current);};
   row.append(box,lab);if(rec.format!=='mp3')row.append(b);
   if(browserOnly()&&rec.ready){
    const direct=mk('button',null,'Descarregar');direct.className='quiet';direct.type='button';
    direct.setAttribute('aria-label',tDelivery('Descarregar')+' '+tDelivery(rec.name));
    direct.onclick=()=>{
     if(!active()||exporting)return;
     const current=makeFiles().find(f=>f.id===rec.id);
     if(current?.ready)void exportRows([layoutRecord(current)],'');
    };
    row.append(direct);
   }
   group.append(row);
  }
 }
 for(const id of ['onlyVoice','onlyInstrumental','allExtracted','everything','cmpVoice','cmpInstrumental'])$(id).disabled=!ready;
 renderSelection();
}
$('stopPreview').onclick=stop;
$('runSep').onclick=async()=>{
 const state=packageVersion;if(!state||state.busy||modelReady(state)||state.snapshot!==approved)return;
 if(state.newReceipt||(state.snapshot.operation===completedOperation&&state.snapshot.rev!==completedVersion)){
  if(!quotaState?.unlimited&&!window.confirm(tDelivery('Separar esta nova mistura consome outra utilização mensal. Queres continuar?')))return;
  state.busy=true;renderDelivery();studioOp=null;
  if(!await reserveQuota()){state.busy=false;delStatus='Não foi possível autorizar a nova separação.';if(active())renderDelivery();return;}
  state.busy=false;
  if(packageVersion!==state||!active())return;
  state.snapshot.operation=confirmedOp;state.newReceipt=false;
 }
 state.controller=new AbortController();state.busy=true;delStatus='A separar as fontes. O áudio original não é modificado.';renderDelivery();
 try{
  const {rate,length}=state.snapshot;
  if(browserOnly()){
   const separator=globalThis.B6LLocalSeparator;
   if(typeof separator?.separate!=='function')throw Error(tDelivery('A separação local ainda não está disponível. O áudio não saiu do dispositivo.'));
   const output=await separator.separate(state.snapshot,{signal:state.controller.signal,onProgress:f=>{
    if(packageVersion===state&&active()&&Number.isFinite(f))$('separationStatus').textContent=tDelivery('A separar neste dispositivo… {n}%',{n:Math.round(100*Math.min(1,Math.max(0,f)))});
   }});
   if(packageVersion!==state||!active()){output?.dispose?.();return;}
   if(output instanceof Uint8Array&&output.byteLength===6*length*extracted.length)state.data=output;
   else if(output?.length===length&&output?.rate===rate&&typeof output.chunk==='function')state.localResult=output;
   else{output?.dispose?.();throw Error(tDelivery('A resposta não está alinhada com o master.'));}
  }else{
  const paged=length/rate>75;
  const response=await fetch('/api/stems/separate',{method:'POST',headers:{'Content-Type':'audio/wav','X-Studio-Operation':state.snapshot.operation,...(paged?{'X-B6L-Paged':'1'}:{})},body:wav(state.snapshot.master,rate),signal:state.controller.signal});
  if(!response.ok){
   if(response.status===409){state.newReceipt=true;throw Error(tDelivery('A autorização anterior já não pode ser usada. Inicia uma nova separação.'));}
   throw Error(response.status===429?tDelivery('O motor ainda está a terminar outra separação. Tenta novamente em instantes.'):response.status===503?await response.text():tDelivery('O motor de separação está indisponível. Tenta novamente mais tarde.'));
  }
  if(paged){
   const info=await response.json();
   if(!info?.ok||typeof info.key!=='string'||!/^[a-zA-Z0-9_-]{16,128}$/.test(info.key)||info.rate!==rate||info.length!==length){
    if(info?.key)releaseResult(state,info.key);
    throw Error(tDelivery('A resposta não está alinhada com o master.'));
   }
   if(packageVersion!==state||!active()){releaseResult(state,info.key);return;}
   state.resultKey=info.key;state.bleed='off';
  }else{
   if(packageVersion!==state||!active()){void response.body?.cancel().catch(()=>{});return;}
   const raw=await response.arrayBuffer();
   if(packageVersion!==state||!active())return;
   if(raw.byteLength!==6*length*extracted.length)throw Error(tDelivery('A resposta não está alinhada com o master.'));
   state.data=new Uint8Array(raw);
  }
  }
  requiresFreshDelivery=false;completedOperation=state.snapshot.operation;completedVersion=state.snapshot.rev;
  if(packageVersion===state)delStatus=browserOnly()?'Estimativas prontas neste dispositivo. Nenhum áudio foi enviado.':'Estimativas prontas. Usa o mesmo trecho para comparar; os WAV têm a duração completa.';
 }catch(e){if(packageVersion===state)delStatus=e instanceof TypeError?'O motor de separação está indisponível. Tenta novamente mais tarde.' :tDelivery(e.message);}
 finally{state.busy=false;if(packageVersion===state&&!$('delivery').hidden&&state.snapshot===approved)renderDelivery();}
};
async function mp3ForExport(r,signal){
 if(browserOnly()){
  if(!localMp3Ready())throw Error(tDelivery(mp3LocalNotice));
  const result=await globalThis.B6LLocalMp3.encode(r.snapshot,{signal,range:B6LFormats.range(r.snapshot)});
  if(!(result instanceof Blob)||result.type!=='audio/mpeg'||!result.size)throw Error(tDelivery('Não foi possível converter o master para MP3. Tenta novamente ou descarrega em WAV.'));
  return result;
 }
 const input=B6LFormats.masterForMP3(r.snapshot,softwareWav);
 const bytes=new Uint8Array(await input.arrayBuffer());
 const response=await fetch('/api/stems/mp3',{method:'POST',headers:{'Content-Type':'audio/wav','X-Studio-Operation':r.snapshot.operation},body:bytes,signal});
 if(!response.ok){
  void response.body?.cancel().catch(()=>{});
  if(response.status===409)throw Error(tDelivery('A autorização desta versão expirou. Confirma a revisão novamente.'));
  throw Error(tDelivery('Não foi possível converter o master para MP3. Tenta novamente ou descarrega em WAV.'));
 }
 const blob=await response.blob();
 if(blob.type.split(';')[0]!=='audio/mpeg'||!blob.size)throw Error(tDelivery('O servidor não devolveu um MP3 válido.'));
 return blob;
}
async function exportRows(rows,filename,pickHandle=null){
 const {createB6LSeal,downloadB6LSeal,inspectSealSource}=await import('./b6l-seal.mjs');
 if(!rows.length||!active()||exporting||(packageVersion.snapshot.requiresFreshDelivery&&!modelReady(packageVersion)))return;
 const version=packageVersion,valid=()=>active()&&packageVersion===version;
 const controller=new AbortController();version.exportController=controller;exporting=true;
 try{
  let destination=null;
  try{if(pickHandle)destination=await pickHandle;}
  catch(e){if(e?.name==='AbortError'||!B6LZip.canStageLocal())throw e;}
  const diskZip=browserOnly()&&rows.length>1&&B6LZip.mustStream(rows);
  if(diskZip&&!destination&&stagedZip)throw Error(tDelivery(localZipPending));
  if(!valid())return;
  if(diskZip&&!destination&&!B6LZip.canStageLocal())throw Error(tDelivery(zipLargeNotice));
  $('selectionInfo').textContent=tDelivery('A preparar {formats} · cerca de {size} MB…',{formats:formatCounts(rows),size:displaySize(fileSizeMb(rows))});
  await new Promise(resolve=>setTimeout(resolve,30));
  if(!valid())return;
  if(!browserOnly())throw Error(tDelivery('O selo exige processamento local; nenhum áudio foi enviado.'));
  // Encode once before building the ZIP; lazy WAV factories bound temporary memory.
  const mp3=rows.find(r=>r.format==='mp3');
  if(mp3&&browserOnly())$('selectionInfo').textContent=tDelivery('A codificar o MP3 neste dispositivo…');
  const encoded=mp3?await mp3ForExport(mp3,controller.signal):null;
  if(!valid())return;
  const sourceStatus=await inspectSealSource($('audio').files[0]);
  if(!valid())return;
  if(sourceStatus==='credential')throw Error(tDelivery('A fonte contém credenciais de origem. A exportação e o selo requerem preservação verificável.'));
  const canSeal=sourceStatus==='no_credential_found';
  if(!canSeal&&!window.confirm(tDelivery('Não foi possível confirmar a preservação da proveniência. Continuar sem selo?')))return;
  const sealFile=(file,name)=>canSeal?createB6LSeal(file,name,'mesa',sourceStatus):null;
  const saveSeal=(seal,name)=>{if(seal)downloadB6LSeal(seal,name);};
  const make=r=>r.format==='mp3'?encoded:asWav(r);
  if(rows.length===1){const r=rows[0],file=await make(r),name=r.path.split('/').pop();if(!valid())return;const seal=await sealFile(file,name);saveAs(name,file,r.format==='mp3'?'audio/mpeg':'audio/wav');saveSeal(seal,name);}
  else if(diskZip){
   const makeStream=r=>r.format==='mp3'?encoded:B6LFormats.wavStream(r,wavOptions(r));
   const progress=(index,total,pct)=>{
    if(valid())$('selectionInfo').textContent=tDelivery('A gravar ZIP neste dispositivo · ficheiro {index} de {total} · {pct}%',{index:index+1,total,pct});
   };
   if(destination){
    try{await B6LZip.writeLocal(destination,rows,makeStream,valid,progress);}
    catch(e){if(!valid()||!B6LZip.canStageLocal()||!B6LZip.storageFailure(e))throw e;destination=null;}
   }
   if(!destination){
    if(stagedZip)throw Error(tDelivery(localZipPending));
    const item=await B6LZip.stageLocal(rows,makeStream,valid,progress);
    if(!valid()){await item.discard();return;}
    const seal=await sealFile(item.blob,filename);
    item.seal=seal;
    setStagedZip(item,filename);
    saveSeal(seal,filename);
    $('selectionInfo').textContent=tDelivery(localZipReady)+' Selo criptográfico preparado.';
    return;
   }
   if(!valid())return;
   const zipFile=await destination.getFile();
   const zipSeal=await sealFile(zipFile,filename);
   saveSeal(zipSeal,filename);
  }
  else if(!browserOnly()&&globalThis.B6LZip?.useStream(rows)){throw Error('O selo da Mesa ainda não está integrado no ZIP remoto.');}
  else {
   const entries=[];
   for(const r of rows){
    if(!valid())return;
    const file=await make(r),name=r.path.split('/').pop(),seal=await sealFile(file,name);
    entries.push([r.path,()=>file]);if(seal)entries.push([r.path+'.b6l-seal.json',()=>seal]);
   }
   const file=await zip(entries,valid);if(!valid())return;
   const zipSeal=await sealFile(file,filename);
   saveAs(filename,file,'application/zip');saveSeal(zipSeal,filename);
  }
  $('selectionInfo').textContent=tDelivery(rows.length===1?'Descarga iniciada · {formats}':'Descarga iniciada · {formats} num ZIP',{formats:formatCounts(rows)});
 }catch(e){
  if(valid()&&e?.name==='AbortError')renderSelection();
  else if(valid()){
   const error=browserOnly()&&rows.length>1&&B6LZip.storageFailure(e)?tDelivery(zipLargeNotice):String(e.message||e);
   $('selectionInfo').textContent=tDelivery('Não foi possível descarregar: {error}',{error});
  }
 }
 finally{exporting=false;version.exportController=null;}
}
function askDownload(id){
 if(!active()||exporting)return;
 const rows=offerFor(id);if(!rows.length)return;
 const s=packageVersion.snapshot,filename=trackBase(s)+'_'+quickSpec[id][2]+'_'+B6LFormats.suffix(s)+'.zip';
 if(rows.length===1){exportRows(rows,filename);return;}
 if(browserOnly()&&B6LZip.mustStream(rows)&&!B6LZip.canSaveLocal()&&!B6LZip.canStageLocal()){$('selectionInfo').textContent=tDelivery(zipLargeNotice);return;}
 const applies=rows.some(isAttenuated);
 dialogAmount.textContent=summaryText(rows);
 dialogDetail.textContent=applies?tDelivery('As duas versões ajustadas continuam a somar ao master.'):filename;
 dialogWarn.hidden=fileSizeMb(rows)<=512;
 pendingDownload={rows,filename,version:packageVersion};
 if(!zipDialog.open)zipDialog.showModal();
}
for(const id of Object.keys(quickSpec))$(id).onclick=()=>askDownload(id);
