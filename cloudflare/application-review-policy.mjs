// Pure policy. Inputs come from authenticated server state and an allowlisted
// destination, never directly from a browser. This module has no network or writes.
const fields=Object.freeze({
 name:120,country:100,city:100,experience:1000,website:500,message:1400
});
const opaque=v=>typeof v==='string'&&/^[a-zA-Z0-9:_-]{1,120}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>0;
const text=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)?v:null;
async function digest(v){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function payloadFor(target,form){
 if(!form||typeof form!=='object'||Array.isArray(form)||!Array.isArray(target.fields)||target.fields.length>20)return null;
 const mapping=new Map(Object.entries(fields));
 if(Array.isArray(target.categoryFields)){
  if(target.categoryFields.length>12)return null;
  for(const name of target.categoryFields){
   if(typeof name!=='string'||!/^sector_[a-z][a-zA-Z0-9_]{0,40}$/.test(name))return null;
   mapping.set(name,1000);
  }
 }
 if(Object.keys(form).some(key=>!target.fields.includes(key))||new Set(target.fields).size!==target.fields.length)return null;
 const values=[];
 for(const key of target.fields){
  if(typeof key!=='string'||!mapping.has(key))return null;
  const value=text(form[key]??'',mapping.get(key));if(value===null)return null;
  if(key==='website'&&value){
   try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return null;}catch{return null;}
  }
  values.push(Object.freeze([key,value]));
 }
 if(!target.fields.includes('name')||!values.find(([k])=>k==='name')?.[1].trim())return null;
 if(!Array.isArray(target.requiredFields)||target.requiredFields.some(key=>!values.find(([k])=>k===key)?.[1].trim()))return null;
 return Object.freeze(values);
}
export async function makeApplicationReview({applicantId,target,edited,now}={}){
 if(!opaque(applicantId)||!time(now)||!target||target.acceptsAssistedSubmissions!==true||
   !opaque(target.opportunityId)||!opaque(target.destinationId)||!opaque(target.revision)||
   !time(target.deadline)||target.deadline<=now||!text(target.opportunity,160)?.trim()||
   !text(target.organizer,160)?.trim())return null;
 const payload=payloadFor(target,edited);if(!payload)return null;
 const binding={applicantId,opportunityId:target.opportunityId,destinationId:target.destinationId,
   revision:target.revision,opportunity:target.opportunity,organizer:target.organizer,
   deadline:target.deadline,payload};
 return Object.freeze({...binding,reviewedAt:now,expiresAt:Math.min(target.deadline,now+15*60*1000),
   reviewHash:await digest(binding),
   dedupeKey:await digest([applicantId,target.opportunityId,target.destinationId])});
}
export async function authorizeApplicationReview({review,approved,applicantId,target,edited,now}={}){
 // A yes, a successful checkout, or a displayed draft is not interchangeable
 // with the authenticated applicant's explicit approval of this exact review.
 if(approved!==true||!review||review.applicantId!==applicantId||!time(now)||!time(review.reviewedAt)||
   !time(review.expiresAt)||now<review.reviewedAt||now>=review.expiresAt)return null;
 const current=await makeApplicationReview({applicantId,target,edited,now});
 if(!current||current.reviewHash!==review.reviewHash||current.dedupeKey!==review.dedupeKey)return null;
 return Object.freeze({status:'authorized',opportunityId:current.opportunityId,
  destinationId:current.destinationId,reviewHash:current.reviewHash,dedupeKey:current.dedupeKey,
  payload:current.payload,authorizedAt:now,opportunity:current.opportunity,organizer:current.organizer});
}
export function applicationReceipt(authorization,receipt){
 if(authorization?.status!=='authorized'||receipt?.status!=='accepted'||
  receipt.reviewHash!==authorization.reviewHash||receipt.dedupeKey!==authorization.dedupeKey||
  receipt.destinationId!==authorization.destinationId||receipt.opportunityId!==authorization.opportunityId||
  !opaque(receipt.receiptId)||!time(receipt.receivedAt)||receipt.receivedAt<authorization.authorizedAt)return null;
 return {status:'sent',reference:receipt.receiptId,opportunity:authorization.opportunity,
  organizer:authorization.organizer,receivedAt:receipt.receivedAt};
}
