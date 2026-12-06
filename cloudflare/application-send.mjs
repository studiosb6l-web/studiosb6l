import {requestSessionToken} from './session-tokens.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';

const utf8=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export const canSendApplication=async(accountId,env,now)=>{
 const general=env.APPLICATION_SEND_ENABLED==='true';
 const intermediate=env.INTERMEDIATE_APPLICATIONS_ENABLED==='true';
 if((!general&&!intermediate)||env.PRIVATE_INBOX_ENABLED!=='true')return false;
 const membership=await loadPaidMembership(accountId,env,now);
 return membership?.paymentVerified===true&&
  ((membership.plan==='MASTER_PRO'&&(general||intermediate))||(membership.plan==='PRO_BUSINESS'&&general));
};
export async function reviewSeal(request,postingData,recipientName,deadlineMs){
 const secret=requestSessionToken(request);
 if(!secret)return null;
 const key=await crypto.subtle.importKey('raw',utf8.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,utf8.encode(JSON.stringify(['application-review-v1',postingData,recipientName,deadlineMs]))));
}
export function applicationReviewMatches(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64)return false;
 let difference=0;
 for(let i=0;i<64;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);
 return difference===0;
}
export async function applicationInput(request){
 if(!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try {
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>24000){await reader.cancel();return null;}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
 }catch{return null;}
 finally{reader.releaseLock();}
 const entries=[...new URLSearchParams(text)];
 const keys=['id','expires','seal','name','experience','message','confirm'];
 if(entries.length!==keys.length||keys.some(k=>entries.filter(([key])=>key===k).length!==1))return null;
 const data=Object.fromEntries(entries);
 if(data.confirm!=='yes'||!/^\d{13}$/.test(data.expires)||!/^[a-f0-9]{64}$/.test(data.seal))return null;
 for(const [key,min,max] of [['name',1,120],['experience',0,800],['message',1,1400]]){
  const value=data[key].trim().replace(/\r\n?/g,'\n');
  if(value.length<min||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))return null;
  data[key]=value;
 }
 if(/[\n\t]/.test(data.name))return null;
 return data;
}
export async function applicationMessage(accountId,posting,data){
 const bits=new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify(['b6l-direct-application',accountId,posting.id]))));
 bits[6]=(bits[6]&15)|64;bits[8]=(bits[8]&63)|128;
 const h=hex(bits.slice(0,16));
 const id=[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20,32)].join('-');
 return {id,toProfile:posting.profileId,opportunityId:posting.id,body:[
  'Candidatura: '+posting.title, 'Referência: '+posting.id, 'Nome: '+data.name,
  data.experience&&'Experiência: '+data.experience, 'Mensagem: '+data.message,
 ].filter(Boolean).join('\n\n')};
}
