// Server-only policy for a future offboarding job. This module performs no writes.
// All evidence must come from verified account, catalogue and payment records.
export function threeCalendarMonthsAfter(revokedAt){
 if(!Number.isSafeInteger(revokedAt)||revokedAt<=0||revokedAt>8.63e15)return null;
 const start=new Date(revokedAt),year=start.getUTCFullYear(),month=start.getUTCMonth()+3;
 const end=new Date(revokedAt);end.setUTCDate(1);end.setUTCMonth(month);
 const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 end.setUTCDate(Math.min(start.getUTCDate(),last));
 return Number.isSafeInteger(end.getTime())?end.getTime():null;
}
export function offboardedTrackDecision(evidence,now){
 if(!evidence||evidence.ownershipVerified!==true||!Number.isSafeInteger(now))return 'hold';
 const deadline=threeCalendarMonthsAfter(evidence.revokedAt);
 if(deadline===null||evidence.revokedAt>now)return 'hold';
 // A revoked grant alone is not proof of missing paid access.
 if(evidence.planState==='active_music_plan')return evidence.approved===true?'show':'retain_hidden';
 if(evidence.planState!=='confirmed_no_music_plan')return 'retain_hidden';
 if(now<deadline||evidence.openOrders!==false||evidence.sharedObject!==false)return 'retain_hidden';
 if(evidence.everSold!==false)return 'retain_hidden';
 return 'eligible_for_review';
}
