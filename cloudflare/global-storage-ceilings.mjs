// Founder-approved ceilings; decimal GB. Pure policy, not an upload authorization.
export const STORAGE_CEILINGS=Object.freeze({free:5000000000,paid:4000000000,total:9000000000,reserve:1000000000});
export function storageCapacity({freeBytes,paidBytes,otherBytes,providerAllowanceBytes,incomingBytes,tier,verified}={}){
 const values=[freeBytes,paidBytes,otherBytes,providerAllowanceBytes,incomingBytes];
 if(verified!==true||!values.every(n=>Number.isSafeInteger(n)&&n>=0)||incomingBytes===0||!['free','paid'].includes(tier))return false;
 const c=STORAGE_CEILINGS;
 if(freeBytes>c.free||paidBytes>c.paid)return false;
 const total=freeBytes+paidBytes+otherBytes;
 if(!Number.isSafeInteger(total))return false;
 const ceiling=Math.min(c.total,Math.max(0,providerAllowanceBytes-c.reserve));
 return incomingBytes<=ceiling-total&&incomingBytes<=c[tier]-(tier==='free'?freeBytes:paidBytes);
}
