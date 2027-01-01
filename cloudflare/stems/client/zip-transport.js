(() => {
 'use strict';
 const CHUNK=4*1024*1024,LIMIT=120*1024*1024;
 const local=(path)=>'/api/stems/zip/'+path;
 function size(rows){return rows.reduce((a,r)=>a+(Number(r.bytes)||B6LFormats.byteEstimate(r.snapshot)),0);}
 async function stream(rows,make,filename,valid,operation){
  if(globalThis.B6L_BROWSER_ONLY!==false)throw Error("Server ZIP disabled.");
  let key=null,ready=false;
  async function send(path,headers={},body){
   const response=await fetch(local(path),{method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'X-Studio-Operation':operation,...(key?{'X-B6L-Zip':key}:{}),...headers},body});
   const data=await response.json();
   if(!response.ok||!data.ok)throw Error(globalThis.stemT?.('Não foi possível preparar o ZIP por partes.')??'Não foi possível preparar o ZIP por partes.');
   return data;
  }
  try{
   if(!valid())return;
   const reply=await send('start',{'Content-Type':'application/json'},JSON.stringify({name:filename,files:rows.map(r=>r.path)}));
   key=reply.key;
   for(let i=0;i<rows.length;i++){
    if(!valid())return;
    const blob=await make(rows[i]);
    for(let o=0;o<blob.size;o+=CHUNK){
     if(!valid())return;
     const n=Math.min(o+CHUNK,blob.size);
     await send('part',{'Content-Type':'application/octet-stream','X-B6L-Entry':String(i),'X-B6L-Offset':String(o),'X-B6L-Final':n===blob.size?'1':'0'},blob.slice(o,n));
    }
   }
   if(!valid())return;
   const done=await send('finish');
   if(!valid())return;
   if(!/^\/api\/stems\/zip\/download\/[A-Za-z0-9_-]+$/.test(done.url))throw Error('URL inválido.');
   const a=document.createElement('a');a.href=done.url+'?op='+encodeURIComponent(operation);a.download=filename;a.click();ready=true;
  }finally{if(key&&!ready)try{await send('cancel');}catch{}}
 }
 // The browser-only path never sends an entry to the server. Stream STORE
 // entries using ZIP data descriptors; the CRC is calculated as bytes are
 // written so WAV payloads never need to be read twice.
 const BLOB_LIMIT=64*1024*1024, IO=1024*1024;
 const table=Uint32Array.from({length:256},(_,c)=>{for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 const text=(s)=>globalThis.stemT?.(s)??s;
 const bound=rows=>size(rows)+rows.reduce((n,r)=>n+92+2*r.path.length,22);
 const mustStream=rows=>bound(rows)>BLOB_LIMIT;
 const canSaveLocal=()=>typeof globalThis.showSaveFilePicker==='function';
 const canStageLocal=()=>typeof globalThis.navigator?.storage?.getDirectory==='function'&&typeof globalThis.crypto?.randomUUID==='function';
 const storageFailure=e=>['SecurityError','NotAllowedError','NotSupportedError','QuotaExceededError','NotFoundError','InvalidStateError','UnknownError','NoModificationAllowedError'].includes(e?.name);
 async function* readChunks(input,guard){
  if(typeof input.chunks==='function'){
   for await(const part of input.chunks()){guard();yield part;}
  }else{
   for(let o=0;o<input.size;o+=IO){guard();yield new Uint8Array(await input.slice(o,o+IO).arrayBuffer());}
  }
 }
 async function stageLocal(rows,make,valid,onProgress){
  if(!canStageLocal())throw new DOMException('Local download unavailable','NotSupportedError');
  if(!valid())throw Error(text('A revisão mudou.'));
  const storage=navigator.storage;
  const capacity=typeof storage.estimate==='function'?await storage.estimate().catch(()=>({})):null;
  if(Number.isFinite(capacity?.quota)&&Number.isFinite(capacity?.usage)&&capacity.quota-capacity.usage<bound(rows))
   throw new DOMException('Not enough temporary storage','QuotaExceededError');
  const root=await (await storage.getDirectory()).getDirectoryHandle('b6l-zip-temporary',{create:true});
  const name=crypto.randomUUID()+'.zip';let url;
  try{
   if(!valid())throw Error(text('A revisão mudou.'));
   const handle=await root.getFileHandle(name,{create:true});
   if(typeof handle.createWritable!=='function')throw new DOMException('Local download unavailable','NotSupportedError');
   await writeLocal(handle,rows,make,valid,onProgress);
   if(!valid())throw Error(text('A revisão mudou.'));
   const file=await handle.getFile();
   let blob=new Blob([file],{type:'application/zip'});url=URL.createObjectURL(blob);
   // A Blob URL download has no completion event in web pages. Never delete
   // a completed scratch ZIP on a timer, navigation, or result invalidation.
   return {url,blob,replaceBlob(next){URL.revokeObjectURL(url);blob=next;url=URL.createObjectURL(blob);this.url=url;this.blob=blob;},async discard(){await root.removeEntry(name);URL.revokeObjectURL(url);}};
  }catch(e){if(url)URL.revokeObjectURL(url);try{await root.removeEntry(name);}catch{}throw e;}
 }
 function pick(filename){
  if(!canSaveLocal())throw Error(text('ZIP demasiado grande para este navegador. Descarrega as faixas individualmente.'));
  return globalThis.showSaveFilePicker({suggestedName:filename,types:[{description:'ZIP',accept:{'application/zip':['.zip']}}]});
 }
 async function writeLocal(handle,rows,make,valid,onProgress=()=>{}){
  if(!valid())throw Error(text('A revisão mudou.'));
  const out=await handle.createWritable();const central=[],enc=new TextEncoder();let pos=0,done=false;
  const guard=()=>{if(!valid())throw Error(text('A revisão mudou.'));};
  const u=(n)=>{const a=new Uint8Array(n);return [a,new DataView(a.buffer)];};
  const emit=async b=>{guard();await out.write(b);pos+=b.byteLength;};
  try{
   for(let index=0;index<rows.length;index++){
    const r=rows[index];guard();onProgress(index,rows.length,0);
    const begin=pos,blob=await make(r),path=enc.encode(r.path);
    if(!Number.isSafeInteger(blob?.size)||blob.size<0||blob.size>=0xffffffff||begin>=0xffffffff||path.length>65535)throw Error(text('ZIP demasiado grande para este navegador. Descarrega as faixas individualmente.'));
    const [head,h]=u(30+path.length);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x808,true);h.setUint16(12,33,true);h.setUint16(26,path.length,true);head.set(path,30);
    await emit(head);
    let crc=-1,written=0,progressAt=0;
    for await(const bytes of readChunks(blob,guard)){
     if(!(bytes instanceof Uint8Array)||written+bytes.length>blob.size)throw Error('ZIP entry size mismatch.');
     for(let j=0;j<bytes.length;j++)crc=(crc>>>8)^table[(crc^bytes[j])&255];
     await emit(bytes);written+=bytes.length;
     if(written>=progressAt){onProgress(index,rows.length,blob.size?Math.floor(100*written/blob.size):100);progressAt=written+(8*IO);}
    }
    if(written!==blob.size)throw Error('ZIP entry size mismatch.');
    onProgress(index,rows.length,100);
    crc^=-1;const [dd,d]=u(16);d.setUint32(0,0x08074b50,true);d.setUint32(4,crc,true);d.setUint32(8,blob.size,true);d.setUint32(12,blob.size,true);await emit(dd);
    const [entry,e]=u(46+path.length);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x808,true);e.setUint16(14,33,true);e.setUint32(16,crc,true);e.setUint32(20,blob.size,true);e.setUint32(24,blob.size,true);e.setUint16(28,path.length,true);e.setUint32(42,begin,true);entry.set(path,46);central.push(entry);
   }
   const offset=pos;for(const entry of central)await emit(entry);
   if(pos>=0xffffffff||rows.length>65535)throw Error(text('ZIP demasiado grande para este navegador. Descarrega as faixas individualmente.'));
   const [end,e]=u(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,rows.length,true);e.setUint16(10,rows.length,true);e.setUint32(12,pos-offset,true);e.setUint32(16,offset,true);await emit(end);
   guard();await out.close();done=true;
  }finally{if(!done)try{await out.abort();}catch{}}
 }
 globalThis.B6LZip={stream,useStream:rows=>size(rows)>LIMIT,mustStream,canSaveLocal,canStageLocal,storageFailure,pick,writeLocal,stageLocal};
})();
