import {makePreview} from './local-audio.mjs';

export function createLocalTrial({render=makePreview,fetcher=globalThis.fetch,
 newOperation=()=>crypto.randomUUID()}={}){
 let generation=0, pending=null, running=false, buffer=null;
 const base='/api/stems/local-trial/';
 const options={credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
 async function status(){
  const response=await fetcher(base+'status',options);
  return response.ok&&(await response.json()).available===true;
 }
 async function start(file){
  if(running||pending||buffer)throw new Error('trial_busy');
  const current=generation;
  running=true;
  try{
   if(!await status())throw new Error('trial_unavailable');
   if(current!==generation)return false;
   const audio=await render(file);
   if(current!==generation)return false;
   pending={operation:newOperation(),audio};
  }finally{if(current===generation)running=false;}
  return current===generation&&await consume();
 }
 async function consume(){
  if(!pending||running)throw new Error('no_pending_preview');
  const current=generation;
  const attempt=pending;
  running=true;
  try{
   const response=await fetcher(base+'consume',{...options,method:'POST',
    headers:{'X-B6L-Trial-Request':attempt.operation}});
   if(current!==generation)return false;
   if(!response.ok){
    if(response.status<500&&response.status!==429)pending=null;
    throw new Error('credit_not_confirmed');
   }
   if((await response.json()).consumed!==true)throw new Error('credit_not_confirmed');
   if(current!==generation)return false;
   buffer=attempt.audio; pending=null;
   return true;
  }finally{if(current===generation)running=false;}
 }
 function clear(){generation++;pending=null;buffer=null;running=false;}
 return {status,start,retry:consume,clear,canRetry:()=>pending!==null,preview:()=>buffer};
}
