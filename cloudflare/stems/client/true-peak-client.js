(()=>{
 'use strict';
 function inspect(channels,rate,{signal,transfer=false}={}){
  return new Promise((resolve,reject)=>{
   let worker;
   try{signal?.throwIfAborted();worker=new Worker('./true-peak-worker.js');}
   catch(e){reject(e);return;}
   const end=(error,result)=>{
    signal?.removeEventListener('abort',cancel);
    worker.terminate();error?reject(error):resolve(result);
   };
   const cancel=()=>end(signal.reason??new DOMException('Cancelado','AbortError'));
   signal?.addEventListener('abort',cancel,{once:true});
   worker.onerror=()=>end(new Error('Não foi possível medir o pico verdadeiro.'));
   worker.onmessage=({data:r})=>r?.error||!Number.isFinite(r?.peak)||r.peak<0||!Array.isArray(r.channels)
    ?end(new Error('Não foi possível medir o pico verdadeiro.')):end(null,r);
   try{worker.postMessage({channels,rate},transfer?[...new Set(channels.map(a=>a.buffer))]:[]);}
   catch(e){end(e);}
  });
 }
 globalThis.B6LTruePeakClient=Object.freeze({inspect,async measure(channels,rate,opts){return (await inspect(channels,rate,opts)).peak;}});
})();
