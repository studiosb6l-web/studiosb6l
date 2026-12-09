/* Approved audio is sent only to a same-origin Web Worker, never to HTTP. */
(() => {
 'use strict';
 const script=document.currentScript.src;
 function available(){return typeof Worker==='function'&&typeof WebAssembly==='object'&&!!globalThis.crypto?.subtle;}
 function separate(snapshot,{signal,onProgress}={}) {
  const {rate,length,master}=snapshot;
  if(!available())return Promise.reject(Error('Este navegador não suporta a separação local. Abre o projeto num computador compatível.'));
  if(![44100,48000].includes(rate)||!Number.isSafeInteger(length)||length<1||length>360*rate||master?.length!==2||master.some(a=>!(a instanceof Float32Array)||a.length!==length))
   return Promise.reject(Error('Formato de áudio incompatível com a separação local.'));
  if(signal?.aborted)return Promise.reject(signal.reason??new DOMException('Aborted','AbortError'));
  return new Promise((resolve,reject)=>{
   const w=new Worker(new URL('./local-separation-worker.js',script),{type:'module',name:'STUDIOSB6L local audio'});
   const name='tmp-'+Date.now()+'-'+crypto.randomUUID();
   let chunks=Array.from({length:7},()=>[]),received=0,stopped=false,disposed=false,scratch=false;
   const storage=async()=>await (await navigator.storage.getDirectory()).getDirectoryHandle('b6l-stems-temporary');
   const discard=()=>{disposed=true;if(length>40*rate)void storage().then(dir=>dir.removeEntry(name,{recursive:true})).catch(()=>{});};
   window.addEventListener('pagehide',discard,{once:true});
   const close=()=>{if(stopped)return;stopped=true;signal?.removeEventListener('abort',cancel);w.terminate();};
   const fail=e=>{close();chunks=[];window.removeEventListener('pagehide',discard);discard();reject(e);};
   const cancel=()=>fail(signal?.reason??new DOMException('Aborted','AbortError'));
   signal?.addEventListener('abort',cancel,{once:true});
   w.onerror=e=>{e.preventDefault();fail(Error('Não foi possível iniciar o motor de separação local.'));};
   w.onmessage=({data:d})=>{
    if(d.kind==='progress'){
     onProgress?.(Math.min(1,Math.max(0,d.value)));
    }else if(d.kind==='pcm-file'){
     if(d.start!==received||!Number.isSafeInteger(d.frames)||d.frames<1||d.start+d.frames>length){fail(Error('A resposta não está alinhada com o master.'));return;}
     scratch=true;received+=d.frames;
    }else if(d.kind==='pcm'){
     if(d.start!==received||!Array.isArray(d.buffers)||d.buffers.length!==7||
        !Number.isSafeInteger(d.frames)||d.frames<1||received+d.frames>length||
        d.buffers.some(b=>!(b instanceof ArrayBuffer)||b.byteLength!==6*d.frames)) {
      fail(Error('A resposta não está alinhada com o master.'));return;
     }
     d.buffers.forEach((v,i)=>chunks[i].push(v));received+=d.frames;
    }else if(d.kind==='done'){
     if(received!==length||!!d.scratch!==scratch){fail(Error('A resposta não está alinhada com o master.'));return;}
     close();
     // Blob-backed data stays on the device. Nothing is written to app storage.
     // Browsers may internally back large Blobs by transient local disk.
     let tracks=[],localDir;
     try{
      if(scratch)localDir=storage().then(root=>root.getDirectoryHandle(name));
      else tracks=chunks.map(list=>new Blob(list,{type:'application/octet-stream'}));
     }catch(e){fail(e);return;}finally{chunks=[];}
     resolve({
      length,rate,
      dispose(){tracks=[];window.removeEventListener('pagehide',discard);discard();},
      async chunk(index,start,end,{signal:requestSignal}={}){
       if(requestSignal?.aborted)throw requestSignal.reason??new DOMException('Aborted','AbortError');
       if(disposed||!Number.isInteger(index)||index<0||index>=7||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
          start<0||end<=start||end>length||end-start>rate*12)
        throw Error('A resposta não está alinhada com o master.');
       const file=scratch?await (await (await localDir).getFileHandle('track-'+index+'.pcm')).getFile():tracks[index];
       const result=new Uint8Array(await file.slice(start*6,end*6).arrayBuffer());
       if(requestSignal?.aborted)throw requestSignal.reason??new DOMException('Aborted','AbortError');
       return result;
      }
     });
    }else if(d.kind==='error'){
     fail(Error(d.code==='assets'?'Os ficheiros da separação local ainda não estão disponíveis.':d.code==='storage'?'O navegador não tem espaço temporário suficiente para esta faixa. Experimenta no computador.':'Não foi possível separar a música neste navegador.'));
    }
   };
   try{w.postMessage({rate,length,master,name});}catch(e){fail(e);}
  });
 }
 globalThis.B6LLocalSeparator=Object.freeze({available,separate});
})();
