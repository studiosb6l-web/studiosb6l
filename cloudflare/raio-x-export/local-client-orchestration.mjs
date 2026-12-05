// Private integration module. Not served or wired to any site route.
// Server grant and idempotent reservation are the authorization boundary;
// they must derive the account from its session, never from this module.
export function createLocalRxExport({
 checkAccess, reserveOnce, openLocalFile, decodeLocalFile, renderLocalVideo,
 newOperationId=()=>crypto.randomUUID()
}) {
 const validFormat=format=>format==='mp3'||format==='wav';
 const allowed=(grant,format)=>grant?.allowed===true&&grant.format===format;
 let job=null,busy=false;
 const run=async work=>{
  if(busy)return {ok:false,reason:'busy'};
  busy=true;
  try{return await work();}
  catch{return {ok:false,reason:'try_later'};}
  finally{busy=false;}
 };
 return Object.freeze({
  select(format){
   return run(async()=>{
    job=null;
    if(!validFormat(format))return {ok:false,reason:'invalid_format'};
    const grant=await checkAccess({format});
    if(!allowed(grant,format))return {ok:false,reason:'access_denied'};
    if(!Number.isInteger(grant.remaining)||grant.remaining<1||grant.remaining>10)
     return {ok:false,reason:'quota_unavailable'};
    const file=await openLocalFile(format);
    if(!file)return {ok:false,reason:'cancelled'};
    // The picker can stay open long enough for access to change.
    const current=await checkAccess({format});
    if(!allowed(current,format))return {ok:false,reason:'access_denied'};
    if(!Number.isInteger(current.remaining)||current.remaining<1||current.remaining>10)
     return {ok:false,reason:'quota_unavailable'};
    const decoded=await decodeLocalFile(file,format);
    if(!decoded)return {ok:false,reason:'invalid_local_file'};
    job={format,decoded,operationId:newOperationId()};
    return {ok:true};
   });
  },
  export(){
   return run(async()=>{
    if(!job)return {ok:false,reason:'select_file_first'};
    const {format,operationId,decoded}=job;
    // Do not block a previously reserved retry just because it spent the last
    // slot. The server verifies both entitlement and the exact operation ID.
    const receipt=await reserveOnce({format,operationId});
    if(receipt?.ok!==true){
     const reason=typeof receipt?.reason==='string'?receipt.reason:'access_denied';
     if(reason==='access_denied'||reason==='paid_subscription_required'||reason==='ambassador_blocked')
      job=null;
     return {ok:false,reason};
    }
    const video=await renderLocalVideo(decoded,format);
    if(!video)return {ok:false,reason:'export_failed'};
    // Discard the result if access changed while rendering.
    if(!allowed(await checkAccess({format}),format)){
     job=null;
     return {ok:false,reason:'access_denied'};
    }
    job=null;
    return {ok:true,video};
   });
  },
  clear(){
   if(busy)return false;
   job=null;
   return true;
  }
 });
}
