/* No audio HTTP, OPFS, IndexedDB, localStorage or analytics.
 * Model and WASM are immutable, same-origin public-code assets only. */
const N=343980,NATIVE=44100,Q=8388607,LIMIT=Math.round(.7943*Q);
const BASE=new URL('./assets/',import.meta.url);
const NAME='htdemucs-6s.onnx.part';
let phase='assets';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const pcm=x=>Math.round(Q*clamp(Number.isFinite(x)?x:0,-1,1));
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
function dto(x,lo,hi){
 const width=(hi-lo)*.075,safe=Math.max(1,width);
 if(x>hi-width)return Math.round(hi-width+width*Math.tanh((x-hi+width)/safe));
 if(x<lo+width)return Math.round(lo+width+width*Math.tanh((x-lo-width)/safe));
 return Math.round(x);
}
function getAt(a,offset,length,j){
 const i=clamp(Math.floor(j),0,length-1),k=Math.min(i+1,length-1),s=clamp(j-i,0,1);
 return a[offset+i]+s*(a[offset+k]-a[offset+i]);
}
function put(o,i,x){o[i]=x;o[i+1]=x>>8;o[i+2]=x>>16;}
function progress(value){postMessage({kind:'progress',value});}
async function loadModel(){
 const r=await fetch(new URL('local-model.json',BASE),{credentials:'same-origin',redirect:'error'});
 if(!r.ok)throw Error('Missing local model');
 const info=await r.json();
 if(info.format!==1||info.size<1024||info.size>150000000||!Array.isArray(info.parts)||info.parts.length!==7||!Array.isArray(info.order)||info.order.join(',')!=='drums,bass,other,vocals,guitar,piano')
  throw Error('Invalid model manifest');
 const bytes=new Uint8Array(info.size);
 let pos=0;
 for(const [i,p] of info.parts.entries()){
  if(p.name!==NAME+i||!Number.isSafeInteger(p.size)||p.size<1||p.size>20971520||pos+p.size>info.size||!/^[a-f0-9]{64}$/.test(p.sha256))throw Error('Invalid model part');
  const r=await fetch(new URL(p.name,BASE),{credentials:'same-origin',redirect:'error'});
  if(!r.ok)throw Error('Missing model part');
  const data=await r.arrayBuffer();
  if(data.byteLength!==p.size||hex(await crypto.subtle.digest('SHA-256',data))!==p.sha256)throw Error('Model checksum mismatch');
  bytes.set(new Uint8Array(data),pos);pos+=p.size;progress(.22*pos/info.size);
 }
 if(pos!==info.size)throw Error('Incomplete model');
 return bytes;
}
async function localScratch(length,rate,name) {
 if(length<=rate*40)return null;
 try{
  const root=await navigator.storage.getDirectory();
  const base=await root.getDirectoryHandle('b6l-stems-temporary',{create:true});
  const now=Date.now();
  // Clear abandoned sessions older than twelve hours on this device only.
  for await(const [n] of base.entries()){
   const stamp=/^tmp-([0-9]{13})-[0-9a-f-]{36}$/.exec(n);
   if(stamp&&now-Number(stamp[1])>12*3600000)
    await base.removeEntry(n,{recursive:true}).catch(()=>{});
  }
  const estimate=await navigator.storage.estimate();
  if(estimate.quota&&estimate.quota-(estimate.usage||0)<length*42+8*1024*1024)
   throw Error('Not enough temporary local storage');
  const dir=await base.getDirectoryHandle(name,{create:true});
  const handles=[];
  try{
   for(let i=0;i<7;i++)handles.push(await (await dir.getFileHandle('track-'+i+'.pcm',{create:true})).createSyncAccessHandle());
  }catch(e){for(const h of handles)h.close();await base.removeEntry(name,{recursive:true}).catch(()=>{});throw e;}
  return {
   append(outputs,start){for(let i=0;i<7;i++)if(handles[i].write(outputs[i],{at:start*6})!==outputs[i].length)throw Error('Short write');},
   async finish(ok){for(const h of handles){try{if(ok)h.flush();}finally{h.close();}}if(!ok)await base.removeEntry(name,{recursive:true}).catch(()=>{});}
  };
 }catch(e){phase='storage';throw e;}
}
async function run({rate,length,master,name}){
 const local=await localScratch(length,rate,name);
 let complete=false,net,prev=null;
 try{
 const ort=await import(new URL('ort.wasm.min.mjs',BASE).href);
 ort.env.wasm.wasmPaths=BASE.href;
 ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,Math.max(1,navigator.hardwareConcurrency||1)):1;
 net=await ort.InferenceSession.create(await loadModel(),{executionProviders:['wasm'],graphOptimizationLevel:'disabled'});
 phase='audio';
 const win=Math.round(N*rate/NATIVE),step=Math.round(win*.75),overlap=win-step;
 const input=new Float32Array(N*2);
  for(let start=0;start<length;start+=step){
   const valid=Math.min(win,length-start);
   input.fill(0);
   for(let c=0;c<2;c++)for(let j=0;j<N&&j*rate/NATIVE<valid;j++){
    // The sample-rate round trip does not set the delivered duration: every
    // output is reconciled on the original approved stereo frame clock.
    input[c*N+j]=getAt(master[c],start,valid,j*rate/NATIVE);
   }
   const tensor=new ort.Tensor('float32',input,[1,2,N]);
   const out=await net.run({[net.inputNames[0]]:tensor});
   tensor.dispose();
   const current=out[net.outputNames[0]];
   if(!current||current.dims.join(',')!=='1,6,2,'+N)throw Error('Unexpected model output');
   const data=current.data;
   const emit=start+win>=length?valid:step;
   const outputs=Array.from({length:7},()=>new Uint8Array(emit*6));
   const stemOrder=[0,1,4,5,2],parts=new Int32Array(5);
   for(let j=0;j<emit;j++){
    const a=prev && j<overlap ? .5-.5*Math.cos(Math.PI*j/overlap):1;
    const pos=j*NATIVE/rate,back=(j+step)*NATIVE/rate;
    for(let c=0;c<2;c++){
     const target=pcm(master[c][start+j]);
     const estimate=(k)=>{
      const offset=(k*2+c)*N;
      const v=getAt(data,offset,N,pos);
      const full=a===1?v:a*v+(1-a)*getAt(prev.data,offset,N,back);
      return Number.isFinite(full)?full*Q:0;
     };
     const voice=dto(estimate(3),Math.max(-LIMIT,target-LIMIT),Math.min(LIMIT,target+LIMIT));
     const rest=target-voice;
     let residue=rest;
     for(let k=0;k<5;k++)residue-=parts[k]=dto(estimate(stemOrder[k]),-LIMIT,LIMIT);
     // Keep the stem sum exact. Assign the model's reconstruction difference
     // to Other first, then to sources with remaining safe headroom.
     for(const k of [4,0,1,2,3]){
      const move=clamp(residue,-LIMIT-parts[k],LIMIT-parts[k]);parts[k]+=move;residue-=move;
      if(!residue)break;
     }
     if(residue)throw Error('Stem sum outside PCM bounds');
     const p=j*6+c*3;put(outputs[0],p,voice);put(outputs[1],p,rest);
     for(let k=0;k<5;k++)put(outputs[k+2],p,parts[k]);
    }
   }
   if(prev)prev.dispose();prev=current;
   for(const name of Object.keys(out))if(out[name]!==current)out[name].dispose();
   if(local){local.append(outputs,start);postMessage({kind:'pcm-file',start,frames:emit});}
   else{const buffers=outputs.map(o=>o.buffer);postMessage({kind:'pcm',start,frames:emit,buffers},buffers);}
   progress(.22+.78*(start+emit)/length);
   if(start+emit>=length)break;
  }
   complete=true;
 }finally{if(prev)prev.dispose();try{await net?.release();}finally{await local?.finish(complete);}}
 postMessage({kind:'done',scratch:!!local});
}
self.onmessage=({data})=>{
 self.onmessage=null;
 run(data).catch(e=>{ console.error('Local separation failed',e?.message||e);postMessage({kind:'error',code:phase}); });
};
