const SHA256=/^[0-9a-f]{64}$/;
const ISRC=/^QT9BX[0-9]{7}$/;
const MAX_FILE=160*1024*1024;
const TEST_STATUS='not_attested';
const SCHEMA='studiosb6l.integrity.v1';
const jsx='application/json';
const base64url=/^[A-Za-z0-9_-]+$/;
const messages={
 pt:['Selo STUDIOSB6L (teste)','Emite um registo de integridade para o WAV ou MP3 acabado de descarregar. O servidor recebe apenas a impressão digital e os dados indicados. Não é C2PA nem comprova autoria ou data de criação.','Título da faixa','ISRC já atribuído','Assinar este ficheiro de teste','A calcular e verificar…','Registo de teste assinado e verificado.','Abrir registo','Não foi possível confirmar o registo. Não consideres o ficheiro verificado.','Verificar selo STUDIOSB6L (teste)','Arrasta um WAV ou MP3 para aqui, ou escolhe um ficheiro. Só a impressão digital sai do dispositivo.','Corresponde ao ficheiro registado pela STUDIOSB6L. Sem carimbo de tempo independente.','Nenhum registo de teste corresponde a este ficheiro. Isso não prova que tenha sido alterado.','Escolhe um único WAV ou MP3 até 160 MB.','Usa um título e o ISRC completo já atribuído (QT9BX e sete algarismos).'],
 en:['STUDIOSB6L seal (test)','Issue an integrity record for the WAV or MP3 you just downloaded. Only the fingerprint and the details below reach the server. This is not C2PA and does not prove authorship or creation time.','Track title','Existing ISRC','Sign this test file','Calculating and checking…','Test record signed and verified.','Open record','The record could not be verified. Do not treat this file as verified.','Verify a STUDIOSB6L seal (test)','Drop a WAV or MP3 here, or choose a file. Only the fingerprint leaves your device.','File matches the record signed by STUDIOSB6L. No independent timestamp.','No test record matches this file. This does not prove tampering.','Choose a single WAV or MP3 up to 160 MB.','Use a title and the assigned ISRC (QT9BX and seven digits).']
};
const labels=()=>messages[globalThis.document?.documentElement?.lang?.toLowerCase().split('-')[0]]||messages.en;
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
const api=(origin,path)=>new URL(path,origin).href;
async function json(origin,path,{data,signal,auth=false,fetcher=fetch}={}){
 const init={cache:'no-store',credentials:auth&&new URL(origin).origin===globalThis.location?.origin?'same-origin':'omit',redirect:'error',signal};
 if(data!==undefined)Object.assign(init,{method:'POST',headers:{'Content-Type':jsx},body:JSON.stringify(data)});
 const r=await fetcher(api(origin,path),init);
 if(!r.ok){const e=new Error('Provenance service unavailable');e.status=r.status;throw e;}
 if(!/^application\/json(?:;|$)/i.test(r.headers.get('Content-Type')||''))throw Error('Invalid response');
 return r.json();
}
export async function fingerprint(file){
 if(!(file instanceof Blob)||file.size<1||file.size>MAX_FILE)throw Error('Invalid audio size');
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
// Conservative eligibility check, not a C2PA validator. Unknown metadata stays unsealed.
export async function inspectSealSource(blob){
 if(!(blob instanceof Blob)||blob.size<12||blob.size>250*1024*1024)return 'unverified';
 const read=(p,n)=>blob.slice(p,p+n).arrayBuffer(),tag=(v,p)=>String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));
 const header=new DataView(await read(0,12));
 if(tag(header,0)!=='RIFF'||tag(header,8)!=='WAVE'||header.getUint32(4,true)!==blob.size-8)return 'unverified';
 let offset=12,count=0,fmt=false,data=false,unknown=false;
 while(offset+8<=blob.size&&count++<256){
  const h=new DataView(await read(offset,8)),kind=tag(h,0).toLowerCase(),n=h.getUint32(4,true),end=offset+8+n+(n%2);
  if(end>blob.size)return 'unverified';
  if(['c2pa','jumb'].includes(kind))return 'credential';
  if(kind==='fmt ')fmt=n>=16;
  else if(kind==='data')data=n>0;
  else if(kind==='list'&&n>=4){
   const b=new DataView(await read(offset+8,4));
   if(tag(b,0)!=='INFO'||n>262144)unknown=true;
   else {
    const s=new TextDecoder().decode(await read(offset+8,n));
    if(/c2pa|urn:jumbf|content credentials|suno|generative|provenance/i.test(s))return 'credential';
   }
  }else if(!['fact','junk','pad '].includes(kind))unknown=true;
  offset=end;
 }
 return fmt&&data&&!unknown&&offset===blob.size?'no_credential_found':'unverified';
}
function signatureBytes(s){
 if(typeof s!=='string'||s.length!==86||!base64url.test(s))throw Error('Invalid signature');
 const a=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'=='),x=>x.charCodeAt(0));
 if(a.length!==64)throw Error('Invalid signature');
 return a;
}
export async function verifyEnvelope(envelope,keyset,expectedHash){
 if(!SHA256.test(expectedHash)||typeof envelope?.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(envelope.id)||typeof envelope.manifest_json!=='string'||envelope.manifest_json.length>8192)throw Error('Invalid record');
 const m=JSON.parse(envelope.manifest_json);
 if(m.schema!==SCHEMA||typeof m.test_only!=='boolean'||m.scope!=='file_integrity_only'||m.issuer!=='STUDIOSB6L'||m.hash_sha256!==expectedHash||typeof m.kid!=='string'||!m.kid||!Number.isFinite(Date.parse(m.timestamp_utc))||m.timestamp_status!==TEST_STATUS)throw Error('Invalid manifest');
 if(m.id!==envelope.id)throw Error('Mismatched ID');
 const candidates=Array.isArray(keyset?.keys)?keyset.keys.filter(k=>k.kid===m.kid):[];
 if(candidates.length!==1||candidates[0].kty!=='EC'||candidates[0].crv!=='P-256'||'d' in candidates[0])throw Error('Invalid signing key');
 const key=await crypto.subtle.importKey('jwk',candidates[0],{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signatureBytes(envelope.signature),new TextEncoder().encode(envelope.manifest_json));
 if(!ok)throw Error('Invalid signature');
 return {id:envelope.id,manifest:m};
}
async function validated(origin,envelope,hash,signal){
 return verifyEnvelope(envelope,await json(origin,'/.well-known/studiosb6l-pubkey.json',{signal}),hash);
}
const svgNS='http://www.w3.org/2000/svg';
function svgNode(tag,attrs={},label){
 const el=document.createElementNS(svgNS,tag);
 for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
 if(label)el.textContent=label;
 return el;
}
function verifiedBadge(manifest){
 const isTest=manifest.test_only===true,pt=labels()===messages.pt;
 const kind=isTest?(pt?'TESTE':'TEST'):(pt?'INTEGRIDADE':'INTEGRITY');
 const badge=svgNode('svg',{viewBox:'0 0 204 48',width:'204',height:'48',role:'img','aria-label':(pt?'STUDIOSB6L Verified: integridade verificada':'STUDIOSB6L Verified: integrity verified')+(isTest?(pt?', selo de teste':', test seal'):'')});
 badge.append(
  svgNode('rect',{x:'1',y:'1',width:'202',height:'46',rx:'8',fill:'#141823',stroke:'#c89c54','stroke-width':'1.4'}),
  svgNode('path',{d:'M24 7 37 12v10c0 8-5.3 13-13 18-7.7-5-13-10-13-18V12z',fill:'#2b241f',stroke:'#ecc47b','stroke-width':'1.4'}),
  svgNode('path',{d:'m17.5 22.5 4.5 4.5 8.5-9',fill:'none',stroke:'#f9d899','stroke-width':'2.4','stroke-linecap':'round','stroke-linejoin':'round'}),
  svgNode('text',{x:'47',y:'20',fill:'#f9d899','font-family':'system-ui, sans-serif','font-size':'12','font-weight':'700'},'STUDIOSB6L VERIFIED'),
  svgNode('text',{x:'47',y:'34',fill:'#f4ede2','font-family':'system-ui, sans-serif','font-size':'9','letter-spacing':'1'},kind)
 );
 return badge;
}
function show(status,message,origin,result){
 status.textContent=message;
 if(result?.id){
  const a=node('a',labels()[7]);
  a.href=api(origin,'/verify/'+encodeURIComponent(result.id));
  const badge=verifiedBadge(result.manifest);
  status.prepend(badge,node('br'));
  status.append(' ',a);
 }
}
export async function mountVerifier(box,origin=location.origin){
 if(!box||!globalThis.crypto?.subtle)return false;
 let state;try{state=await json(origin,'/api/provenance/status');if(state.enabled!==true||typeof state.test_only!=='boolean')return false;}catch{return false;}
 const L=labels().map(x=>state.test_only?x:x.replaceAll(' (teste)','').replaceAll(' (test)','').replaceAll(' de teste','').replaceAll(' test','')); const heading=node('h2',L[9]),pick=node('input'),label=node('label'),status=node('p');
 pick.type='file';pick.accept='.wav,.mp3,audio/wav,audio/mpeg';label.append(L[10],' ',pick);
 status.setAttribute('role','status');
 box.replaceChildren(heading,label,status);box.hidden=false;
 let inflight;
 const verify=async files=>{
  inflight?.abort();const req=inflight=new AbortController();
  if(files?.length!==1||!(/\.(wav|mp3)$/i.test(files[0].name))||files[0].size<1||files[0].size>MAX_FILE){show(status,L[13]);return;}
  show(status,L[5]);
  try{
   const hash=await fingerprint(files[0]);if(req.signal.aborted)return;
   const reply=await json(origin,'/api/provenance/lookup',{data:{hash_sha256:hash},signal:req.signal});
   const result=await validated(origin,reply,hash,req.signal);
   if(result.manifest.test_only!==state.test_only)throw Error('Wrong seal environment');
   if(!req.signal.aborted)show(status,L[11],origin,result);
  }catch(e){if(!req.signal.aborted)show(status,e?.status===404?L[12]:L[8]);}
 };
 pick.addEventListener('change',()=>{void verify(pick.files);});
 box.addEventListener('dragover',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files'))e.preventDefault();});
 box.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer?.files?.length)void verify(e.dataTransfer.files);});
 return true;
}
export async function mountIssuer(box,origin=location.origin){
 if(!box||!globalThis.crypto?.subtle)return null;
 let state;try{state=await json(origin,'/api/provenance/status',{auth:true});if(state.enabled!==true||typeof state.test_only!=='boolean'||state.can_issue!==true)return null;}catch{return null;}
 const L=labels().map(x=>state.test_only?x:x.replaceAll(' (teste)','').replaceAll(' (test)','').replaceAll(' de teste','').replaceAll(' test','')); const heading=node('h2',L[0]),intro=node('p',L[1]),form=node('form'),titleLabel=node('label',L[2]+' '),title=node('input'),isrcLabel=node('label',L[3]+' '),isrc=node('input'),submit=node('button',L[4]),status=node('p');
 title.required=true;title.maxLength=120;isrc.required=true;isrc.maxLength=21;submit.type='submit';submit.className='quiet';
 status.setAttribute('role','status');
 titleLabel.append(title);isrcLabel.append(isrc);form.append(titleLabel,isrcLabel,submit);box.replaceChildren(heading,intro,form,status);
 let candidate, currentRequest;
 const clear=()=>{candidate=null;currentRequest?.abort();currentRequest=null;box.hidden=true;show(status,'');};
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!candidate||!candidate.valid()||currentRequest)return;
  const {blob,valid}=candidate,cleanTitle=title.value.trim(),code=isrc.value.trim().toUpperCase().replace(/[- ]/g,'').replace(/^US(?=QT9BX)/,'');
  if(!cleanTitle||!ISRC.test(code)){show(status,L[14]);return;}
  const req=currentRequest=new AbortController();submit.disabled=true;show(status,L[5]);
  try{
   const hash=await fingerprint(blob);if(req.signal.aborted||!valid())return;
   const reply=await json(origin,'/api/provenance/seals',{data:{hash_sha256:hash,title:cleanTitle,isrc:code},signal:req.signal,auth:true});
   const result=await validated(origin,reply,hash,req.signal);
   if(result.manifest.test_only!==state.test_only)throw Error('Wrong seal environment');
   if(!req.signal.aborted&&valid())show(status,L[6],origin,result);
  }catch{if(!req.signal.aborted&&valid())show(status,L[8]);}
  finally{if(currentRequest===req){currentRequest=null;submit.disabled=false;}}
 });
 function holdForProvenance(){
   clear();box.hidden=false;form.hidden=true;
   show(status,labels()===messages.pt?'Selo não emitido: não foi possível confirmar a preservação da proveniência da fonte.':'Seal not issued: preservation of the source provenance could not be verified.');
 }
 return {
  clear,holdForProvenance,inspectSource:inspectSealSource,
  offer(blob,{valid,trackTitle,trackIsrc}){
   clear();if(!(blob instanceof Blob)||blob.size<1||blob.size>MAX_FILE||!valid())return;
   candidate={blob,valid};title.value=String(trackTitle||'').slice(0,120);isrc.value=String(trackIsrc||'').slice(0,21);
   submit.disabled=false;form.hidden=false;box.hidden=false;
  }
 };
}
