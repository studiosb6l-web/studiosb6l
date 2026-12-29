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
let provenanceIssue=null;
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
 provenanceIssue?.clear();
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
const sealBox=mk('section','b6l-provenance-issue…12405 tokens truncated…sional gratuita</a>`;

const navigationStyle = "body{margin:0;background:#081222;color:#faf3e6;font:1rem/1.6 system-ui}main{max-width:38rem;margin:auto;padding:2rem 1.25rem}h1{color:#f4cd82;font:2rem Georgia,serif}a{color:#ffe0a6;text-underline-offset:.2em}a:focus-visible{outline:2px solid #fff;outline-offset:3px}main a[href]::after{content:\"Entra aqui →\";content:\"Entra aqui →\" / \"\";display:inline-block;margin-inline-start:.5em;font:700 .75rem/1.2 system-ui,sans-serif;border-block-end:1px solid currentColor;vertical-align:baseline}";
const navigationHeaders = {
  ...headers,
  'Content-Type':'text/html; charset=utf-8',
  'Content-Security-Policy':headers['Content-Security-Policy'].replace("style-src 'self'","style-src 'unsafe-inline'"),
};

function page(status,title,content) {
  return new Response(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | STUDIOSB6L</title><style>${navigationStyle}</style></head><body><main><h1>${title}</h1>${content}</main></body></html>`,{
    status,headers:navigationHeaders,
  });
}

async function emptyBody(request) {
  const length = request.headers.get('Content-Length');
  if (length !== null && length !== '0') return false;
  if (!request.body) return true;
  const reader = request.body.getReader();
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return true;
      if (value.byteLength) {
        void reader.cancel().catch(()=>{});
        return false;
      }
    }
  } finally { reader.releaseLock(); }
}

const intermediateRxActive = env => env.RAIO_X_INTERMEDIATE_ENABLED==='true';
async function trialEligibleForSession(env,session){
  if(!await labelTrialEligible(env.DB,session))return false;
  // Checkout is not offered for active Ambassador grants. Preserve any studio
  // exception checked through the existing membership path above the trial.
  return session.role==='visitor'||!await loadActiveAmbassadorGrant(env,session.userId);
}

export async function studioAccountAvailability(env, session, {owner=false}={}) {
  if (!owner && (!authorize(session,'profile:read') || ['visitor','owner'].includes(session.role))) return [];
  const available=Object.keys(studios).filter(id=>active(env,studios[id],owner));
  const mesa=stemsEnabled(env) && (owner || env.STEMS_PILOT_ONLY!=='true' || env.STEMS_PILOT_ACCOUNT_ID===session.userId);
  if (!available.length && !mesa) return [];
  if (!owner) {
    const membership=await loadPaidMembership(session.userId,env,Date.now(),{studio:true});
    if (membership?.plan==='MASTER_PRO'&&intermediateRxActive(env)) return available.includes('raio-x')?['raio-x']:[];
    if (!membership&&available.includes('label')&&labelTrialMode(env,session)&&await trialEligibleForSession(env,session))return ['label'];
    if (membership?.plan!=='PRO_BUSINESS') return [];
  }
  return mesa ? [...available,'stems'] : available;
}
export function studioAccountLinks(env) {
  return Object.entries(studios).filter(([,studio])=>active(env,studio,true))
    .map(([id,studio])=>`<p hidden data-account-tool="${id}"><a href="${lobby}${id}/">${studio.title}</a></p>`).join('')+
    (stemsEnabled(env)?'<p hidden data-account-tool="stems"><a href="/estudio/stems/">Mesa de Stems &amp; Master</a></p>':'');
}

export async function studioMedia(request,env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (url.origin!==ACCOUNT_ORIGIN || request.headers.has('Authorization')) return json(404,'not_available');
  const origin = request.headers.get('Origin');
  if (origin && origin!==ACCOUNT_ORIGIN) return json(403,'origin_not_allowed');
  if (path===lobby) {
    if (request.method!=='GET') return json(405,'method_not_allowed');
    const chosen = url.searchParams.get('sala');
    const selected = Object.hasOwn(studios,chosen) ? [[chosen,studios[chosen]]] : Object.entries(studios);
    const links = selected.map(([id,studio])=>active(env,studio)
      ? `<p><a href="${lobby}${id}/">Abrir ${studio.title}</a></p>`
      : `<p>${studio.title} está temporariamente indisponível. <a href="${WEBSITE_ORIGIN}${studio.preview}">Ver a página pública</a></p>`).join('');
    return page(selected.some(([,studio])=>active(env,studio))?200:503,'Estúdios STUDIOSB6L',
      links+`<p>${account} · ${register} · ${plans}</p>`);
  }

  const [,id,file] = /^\/estudio\/(label|raio-x)\/([^/]*)$/.exec(path)??[];
  if (!id || url.search) return json(404,'not_available');
  const studio = studios[id];
  const api = file==='acesso';
  const somPair=somEnabled(env)&&id==='raio-x'&&file==='master-pair-dsp.mjs';
  const somShared=somEnabled(env)&&(somAssets.has(file)||somPair);
  const somLabel=somEnabled(env)&&id==='label'&&file==='som2030-label-transfer.mjs';
  if (!api && file && !studio.files.includes(file) && !somShared && !somLabel) return json(404,'not_available');
  if (request.method!=='GET' && !(api && request.method==='POST')) return json(405,'method_not_allowed');
  if (request.method==='POST' && origin!==ACCOUNT_ORIGIN) return json(403,'origin_not_allowed');
  if (!active(env,studio,true)) return json(503,'studio_unavailable');
  try {
    if (api || !file) {
      const rate = await checkAuthRate(request,env,'studio');
      if (rate) return json(rate,'try_later');
    }
    const session = await resolveSession(request,env);
    const studioOwner = await verifiedStudioOwner(session,env);
    if (!active(env,studio,studioOwner)) return json(503,'studio_unavailable');
    const now = Date.now();
    const professionalAccess=!studioOwner&&authorize(session,'profile:read')&&!['owner','visitor'].includes(session.role);
    // Evaluate the existing paid/approved studio route first, including exceptions.
    const membership=professionalAccess?await loadPaidMembership(session.userId,env,now,{studio:true}):null;
    const trialMode=id==='label'?labelTrialMode(env,session):null;
    const trialAccess=!studioOwner&&!membership&&!!trialMode&&await trialEligibleForSession(env,session);
    if (!studioOwner&&!trialAccess&&!professionalAccess) {
      const confirmedFreeRegistration=trialMode==='public'&&professionalAdmissionWaiverOpen(env)&&env.PROFESSIONAL_ADMISSION_FREE_PUBLIC==='true';
      return !file ? page(401,studio.title,`<p>${confirmedFreeRegistration?'Entra com a tua conta. Para experimentar e poder subscrever depois na mesma conta, escolhe a conta profissional gratuita.':'Entra com a tua conta profissional.'}</p><p>${account} · ${confirmedFreeRegistration?registerLabelTrial:register}</p>`)
        : json(401,'sign_in_required');
    }
    if(somPair&&!studioOwner)return json(404,'not_available');
    if((somShared||somLabel)&&(trialAccess||!somAllowed(env,studioOwner)))return json(404,'not_available');
    const mp3Only = !studioOwner&&membership?.plan==='MASTER_PRO'&&id==='raio-x'&&intermediateRxActive(env);
    if (!studioOwner&&!trialAccess&&!mp3Only&&membership?.plan!=='PRO_BUSINESS') {
      const otherPlan = ['PRO','MASTER_PRO'].includes(membership?.plan);
      const message = otherPlan ? 'A regra de utilização do teu plano ainda está por definir.'
        : 'É necessária a inscrição profissional paga e uma subscrição confirmada.';
      return !file ? page(403,studio.title,`<p>${message}</p><p>${account} · ${plans}</p>`)
        : json(403,otherPlan?'plan_allowance_pending':'paid_subscription_required');
    }
    if (api) {
      if(trialAccess){
        if(request.method==='GET')return Response.json(await labelTrial(env.DB,session.userId,now,{role:session.role}),{headers});
        const action=request.headers.get('X-Label-Trial-Action');
        const operation=request.headers.get('X-Studio-Operation');
        if(!action||!operation||!await emptyBody(request))return json(400,'invalid_trial_operation');
        const result=await labelTrial(env.DB,session.userId,now,{role:session.role,action,operation});
        const status=result.ok?200:result.reason==='invalid_trial_operation'?400:result.reason==='sign_in_required'?403:409;
        return Response.json(result,{status,headers});
      }
      if(request.method==='POST'&&request.headers.has('X-Label-Trial-Action'))return json(400,'invalid_operation');
      if (studioOwner) {
        if(request.method==='POST'&&!await emptyBody(request))return json(400,'invalid_operation');
        return Response.json({ok:true,unlimited:true,remaining:null,endsAt:null,...await somFlags(env,request,studio,true)},{headers});
      }
      const operation=request.headers.get('X-Studio-Operation');
      const format=request.headers.get('X-Studio-Format');
      const policy=mp3Only?{mp3Only:true,chargeOnAnalysis:true}:{};
      const status = {quota_exhausted:409,operation_required:409,operation_mismatch:409,try_later:503,paid_subscription_required:403};
      if (request.method==='GET') {
        if(id==='raio-x'&&operation&&format==='mp3'){
          const receipt=await readMp3AnalysisReceipt(env.DB,session.userId,operation,now,intermediateRxActive(env));
          return Response.json({...businessQuotaPanel(receipt,now),...policy},{status:receipt.ok?200:(status[receipt.reason]??400),headers});
        }
        return Response.json({...businessQuotaPanel(await businessUses(env.DB,session.userId,now),now),...await somFlags(env,request,studio),...policy},{headers});
      }
      if (!await emptyBody(request)) return json(400,'invalid_operation');
      if(mp3Only&&format!=='mp3')return json(415,'mp3_required');
      const reservationNow = Date.now();
      const result = await reserveBusinessUse(env.DB,session.userId,studio.action,operation,reservationNow,{format:id==='raio-x'&&format==='mp3'?'mp3':'wav',intermediateEnabled:intermediateRxActive(env)});
      return Response.json({...businessQuotaPanel(result,reservationNow),...await somFlags(env,request,studio),...policy},{status:result.ok?200:(status[result.reason]??400),headers});
    }
    // Reuse the canonical, bundled Mesa engine. This is a private studio asset
    // request after entitlement checks, not a public /__stems_package route.
    const binding = somShared ? env.STEMS_ASSETS||env.STUDIO_MEDIA_ASSETS : env.STUDIO_MEDIA_ASSETS;
    const assetPath = somShared ? (env.STEMS_ASSETS?'/':STUDIO_ASSET_PREFIX)+file : '/'+(file||studio.page);
    const asset = await binding.fetch(new Request(ACCOUNT_ORIGIN+assetPath));
    const outgoing = new Headers(asset.headers);
    if (file.endsWith('.mjs') || file.endsWith('.js')) outgoing.set('Content-Type','text/javascript; charset=utf-8');
    if (somShared&&file.endsWith('.css')) outgoing.set('Content-Type','text/css; charset=utf-8');
    for (const [name,value] of Object.entries(headers)) outgoing.set(name,value);
    if (!file && id==='label') outgoing.set('Permissions-Policy',trialAccess?'microphone=(self), camera=()':'microphone=(self), camera=(self)');
    return new Response(asset.body,{status:asset.status,headers:outgoing});
  } catch {
    return json(503,'try_later');
  }
}
