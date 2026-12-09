const ACCESS='/api/stems/som2030-access';
const TAKE_DB='b6l-som2030-handoff-v1';
const TAKE_STORE='takes';
const UUID_V4=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SESSION_KEY=/^[0-9a-f]{64}$/;
const TAKE_HASH=/^#som2030-take=([0-9a-f-]{36})$/;
const MAX_TAKE=250*1024*1024;
const MAX_LIFETIME=90_000;

async function allow(current=null){
 if(current!==null&&!UUID_V4.test(current.operation??''))return false;
 try{
  const headers=current?{'X-Studio-Operation':current.operation}:undefined;
  const response=await fetch(ACCESS,{method:'GET',headers,cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!response.ok)return false;
  const body=await response.json();
  return body?.ok===true&&body?.som2030===true?body:false;
 }catch{return false;}
}
function takeFromLocation(){
 const hash=location.hash;
 if(!hash.startsWith('#som2030-take='))return null;
 const token=TAKE_HASH.exec(hash)?.[1];
 window.history.replaceState(window.history.state,'',location.pathname+location.search);
 return UUID_V4.test(token??'')?token:null;
}
export async function redeemLabelTake(token,sessionKey){
 if(!UUID_V4.test(token??'')||!SESSION_KEY.test(sessionKey??'')||!globalThis.indexedDB)return null;
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(TAKE_DB,1);
  let settled=false;
  req.onupgradeneeded=()=>{
   if(!req.result.objectStoreNames.contains(TAKE_STORE))req.result.createObjectStore(TAKE_STORE,{keyPath:'token'});
  };
  req.onerror=req.onblocked=()=>{settled=true;reject(new Error('take_unavailable'));};
  req.onsuccess=()=>{if(settled)req.result.close();else resolve(req.result);};
 });
 let item;
 try{
  item=await new Promise((resolve,reject)=>{
   const tx=db.transaction(TAKE_STORE,'readwrite'), store=tx.objectStore(TAKE_STORE);
   const request=store.get(token);
   let take=null;
   request.onsuccess=()=>{
    const row=request.result;
    if(!row)return;
    if(row.expiresAt<=Date.now()){store.delete(token);return;}
    if(row.sessionKey!==sessionKey)return;
    take=row;store.delete(token);
   };
   tx.oncomplete=()=>resolve(take);
   tx.onabort=tx.onerror=()=>reject(new Error('take_unavailable'));
  });
 }finally{db.close();}
 const now=Date.now();
 if(!item||item.token!==token||!(item.blob instanceof Blob)||item.blob.type!=='audio/wav'||
    item.blob.size<44||item.blob.size>MAX_TAKE||
    !Number.isSafeInteger(item.createdAt)||!Number.isSafeInteger(item.expiresAt)||
    item.createdAt>now||item.expiresAt<=now||item.expiresAt-item.createdAt>MAX_LIFETIME)return null;
 const name=String(item.fileName??'').replace(/[\x00-\x1f\x7f/\\\u202a-\u202e\u2066-\u2069]/g,'-').trim().slice(0,200).replace(/\.wav$/i,'');
 return new File([item.blob],(name||'LABEL-Take')+'.wav',{type:'audio/wav'});
}

const get=id=>document.getElementById(id);
const token=takeFromLocation();
const initialLoad=loadId;
let panel,host,bound;
function sync(){
 const candidate=approved;
 if(!panel||!host)return;
 const valid=!!candidate&&(!settingsDirty)&&UUID_V4.test(candidate.operation??'');
 if(!valid){if(bound)panel.clear();bound=null;host.hidden=true;return;}
 if(candidate!==bound){
  bound=candidate;
  panel.setSource({
   channels:candidate.master,
   sampleRate:candidate.rate,
   title:candidate.title||candidate.sourceInfo?.INAM||mesaAudioFilename||'Master',
  });
 }
 host.hidden=false;
 const slot=get('delivery').hidden?get('som2030ReviewSlot'):get('som2030DeliverySlot');
 if(host.parentElement!==slot){panel.pause?.();slot.append(host);}
}
const valid=()=>!!bound&&bound===approved&&!settingsDirty&&!processing;
async function authorizeBound(){
 const snapshot=bound;
 return valid()&&await allow(snapshot)&&snapshot===bound&&valid();
}

async function start(){
 const access=await allow();
 if(!access)return;
 // Read and delete the one-time token only on this trusted private page. Loading
 // the recording never reserves quota; Processar áudio retains its existing flow.
 if(token&&loadId===initialLoad){
  try{
   const file=await redeemLabelTake(token,access.som2030HandoffSession);
   if(loadId===initialLoad){
    if(file){if(await loadMesaAudio(file))report(stemT('Gravação da LABEL aberta neste dispositivo. Processa e confirma antes de ligar o Som 2030.'));}
    else report(stemT('A gravação da LABEL expirou ou já foi aberta. Volta à LABEL para preparar outra.'));
   }
  }catch{if(loadId===initialLoad)report(stemT('A gravação da LABEL expirou ou já foi aberta. Volta à LABEL para preparar outra.'));}
 }
 const {mountSom2030}=await import('./som2030-panel.mjs');
 host=document.createElement('section');host.id='mesaSom2030';host.className='panel';host.hidden=true;
 host.dataset.noL10n='';
 panel=mountSom2030(host,{
  lang:document.documentElement.lang,
  baseLabel:globalThis.stemT?.('Master aprovado · sem Som 2030')??'Master aprovado · sem Som 2030',
  keepLabel:globalThis.stemT?.('Manter master aprovado')??'Manter master aprovado',
  canExport:valid,
  onStart:authorizeBound,
  authorizeExport:authorizeBound,
  beforePlayback:()=>{stop();stopStageAudio();}
 });
 for(const event of ['b6l-master-confirmed','b6l-mesa-view-changed','b6l-invalidate'])window.addEventListener(event,sync);
 window.addEventListener('b6l-mesa-playback',()=>panel.pause?.());
 window.addEventListener('pagehide',event=>{if(!event.persisted){panel.destroy();bound=null;}});
 sync();
}
if(get('som2030ReviewSlot')&&get('som2030DeliverySlot'))void start().catch(()=>{});
