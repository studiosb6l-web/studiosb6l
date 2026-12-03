import {canHost,canJoin,canReserveQuota,LIMITS} from './ambassador-session-policy.mjs';
import {canReserveTransmission} from './transmission-budget.mjs';
import {holdsRoomInvitation,mayHostTraining} from './transmission-invitations.mjs';
// Internal boundary only. The store must implement an atomic transaction and
// obtain current membership, counters and provider metrics from trusted sources.
// Trusted adapter evidence only. A free allowance, local timer or token expiry
// alone is not proof of either control. Evidence must cover the whole booking.
function providerProtectionCovers(protection,now,expiresAt){
 return protection?.noOverages===true&&protection?.forcedMediaCutoff===true
  &&Number.isSafeInteger(protection.checkedAt)&&protection.checkedAt>=0&&protection.checkedAt<=now
  &&Number.isSafeInteger(protection.validUntil)&&protection.validUntil>=expiresAt;
}
export async function reserveTransmission({store,accountId,sessionId,action,now=Date.now()}){
 if(!store||typeof store.atomicReserve!=='function'||!accountId||!sessionId||!['host','join'].includes(action))return {allowed:false};
 try{
  const result=await store.atomicReserve({accountId,sessionId,action,now},state=>{
   if(!state||state.stop!==false||state.metricsFresh!==true||!canReserveQuota(state.metrics))return null;
   if(action==='host'){
    if(!providerProtectionCovers(state.providerProtection,now,now+LIMITS.durationMs)||!mayHostTraining(state.hostGrant,accountId,state.purpose,now)||!canHost(state.membership,now)||state.activeElsewhere!==false||state.hostBudgetAvailable!==true||!canReserveTransmission({...state,role:'host',minutes:LIMITS.durationMs/60000},now))return null;
    return {maxParticipants:LIMITS.participants,expiresAt:now+LIMITS.durationMs,warningAt:now+LIMITS.warningMs};
   }
   if(!canJoin({...state,invited:holdsRoomInvitation(state.invitation,accountId,sessionId,now)},now))return null;
   const expiresAt=state.startedAt+LIMITS.durationMs;
   if(!providerProtectionCovers(state.providerProtection,now,expiresAt)||!canReserveTransmission({...state,role:'attendee',minutes:Math.ceil((expiresAt-now)/60000),monthlySessions:state.monthlyLessonsUsed,weeklySessions:state.weeklyLessonsUsed},now))return null;
   return {expiresAt};
  });
  if(result?.allowed!==true||!Number.isFinite(result.expiresAt)||result.expiresAt<=now||result.expiresAt>now+LIMITS.durationMs)return {allowed:false};
  return result;
 }catch{return {allowed:false};}
}
