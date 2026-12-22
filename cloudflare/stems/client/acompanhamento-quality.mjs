const RATE=48000;
const dbName='STUDIOSB6L-acompanhamento-local';
const upper=s=>s.trim().toUpperCase().replaceAll('-','');
export async function checksum(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
async function openDB(){
 const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>{
  const versions=r.result.createObjectStore('versions',{keyPath:'hash'});versions.createIndex('isrc','isrc');};
 return req(r);
}
export async function inspectHistory(record){
 const db=await openDB();try{
  const result=await req(db.transaction('versions').objectStore('versions').index('isrc').getAll(record.isrc));
  return result.find(x=>x.hash!==record.hash&&(x.inputHash!==record.inputHash||x.sampleHash!==record.sampleHash||x.intensity!==record.intensity))??null;
 }finally{db.close();}
}
export async function saveHistory(record){
 const db=await openDB();try{await new Promise((ok,fail)=>{
  const t=db.transaction('versions','readwrite');const store=t.objectStore('versions');const prior=store.index('isrc').getAll(record.isrc);
  prior.onsuccess=()=>{if(prior.result.some(x=>x.hash!==record.hash&&(x.inputHash!==record.inputHash||x.sampleHash!==record.sampleHash||x.intensity!==record.intensity)))t.abort();else store.put(record);};
  t.oncomplete=ok;t.onabort=t.onerror=()=>fail(t.error??new Error('ISRC já associado a outra mistura neste navegador.'));
 });}finally{db.close();}
}
export function normalizeBaseIsrc(s){const id=upper(s);if(id&&!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(id))throw Error('O ISRC da gravação base não está no formato certo.');return id;}
export function createPreflight(input,scale,events){
 const l=input.getChannelData(0),r=input.getChannelData(input.numberOfChannels-1);
 let last=0,baseEnergy=0,diffEnergy=0,flat=0,prevL=0,prevR=0,outsideEnergy=0,outsideCount=0,silent=0,longest=0,newSilent=0,negative=0,peak=0;
 let dL=0,dR=0,dLR=0,e=0,b=0,hops=0,active=false,k=0,windowDelta=0,strongestRatio=0;
 return {
 push(start,a,z){
  if(start!==last||a.length!==z.length)throw Error('Bloco em falta ou fora de ordem.');
  for(let i=0;i<a.length;i++){
   const j=start+i,x=a[i],y=z[i];
   if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('O processamento gerou amostras inválidas.');
   peak=Math.max(peak,Math.abs(x),Math.abs(y));
   if(Math.abs(l[j])>=.998&&Math.abs(l[j]-prevL)<.00015||Math.abs(r[j])>=.998&&Math.abs(r[j]-prevR)<.00015)flat++;
   prevL=l[j];prevR=r[j];
   const u=scale*l[j],v=scale*r[j],delta=(x-u)**2+(y-v)**2;
   baseEnergy+=u*u+v*v;diffEnergy+=delta;windowDelta+=delta;dL+=x*x;dR+=y*y;dLR+=x*y;
   const t=j/RATE;
   while(k<events.length&&events[k].at+events[k].d+.25<t)k++;
   active=k<events.length&&events[k].at-.06<=t;
   if(!active){outsideEnergy+=delta;outsideCount++;}
   e+=(x*x+y*y)/2;b+=(u*u+v*v)/2;
   if(++hops===4800){
    const sameSilence=e/hops<1e-6;silent=sameSilence?silent+.1:0;longest=Math.max(longest,silent);
    newSilent=sameSilence&&b/hops>1e-4?newSilent+.1:0;
    if(newSilent>1.2)throw Error('Silêncio novo grave: exportação bloqueada.');
    if(dL/hops>1e-5&&dR/hops>1e-5&&dLR/Math.sqrt(dL*dR)<-.90)negative+=.1;else negative=0;
    if(negative>=1)throw Error('Fase esquerda/direita em oposição forte: exportação bloqueada.');
    if(b/hops>1e-4)strongestRatio=Math.max(strongestRatio,windowDelta/(2*b));
    hops=0;windowDelta=0;dL=0;dR=0;dLR=0;e=0;b=0;
   }
  }
  last+=a.length;
 },
 finish(){
  if(last!==l.length||peak>.985||flat>Math.max(14,.0003*last))throw Error('Clipping grave ou duração diferente: verifica a fonte antes de exportar.');
  if(outsideCount&&outsideEnergy/outsideCount>6e-6)throw Error('Foi detetada energia inesperada fora das camadas: exportação bloqueada.');
  if(!baseEnergy||!diffEnergy||!events.length)throw Error('O teste não produziu uma camada utilizável.');
  return {peak,longestSilenceSeconds:Math.round(longest*10)/10,relativeChangeDb:10*Math.log10(diffEnergy/baseEnergy),strongestWindowChangeDb:10*Math.log10(Math.max(strongestRatio,1e-16)),warnings:longest>=2.5?['Há silêncios longos na faixa. Confirma se são intencionais.']:[]};
 }
 };
}
