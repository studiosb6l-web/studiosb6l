import {canHost,canJoin,canReserveQuota,LIMITS} from './ambassador-session-policy.mjs';
import {canReserveTransmission} from './transmission-budget.mjs';
// Internal boundary only. The store must implement an atomic transaction and
// obtain current membership, counters and provider metrics from trusted sources.
// The store loads this grant from private, founder-managed records. It must not
// derive it from a self-selected profile sector, subscription or request body.
function mayHostTraining(grant,accountId,purpose,now){
 return grant?.accountId===accountId&&['teacher','trainer'].includes(grant.kind)
  &&['lesson','training'].includes(purpose)&&Number.isSafeInteger(grant.approvedAt)
  &&grant.approvedAt>0&&grant.approvedAt<=now&&grant.revokedAt===null;
}
export async function reserveTransmission({store,accountId,sessionId,action,now=Date.now()}){
 if(!store||typeof store.atomicReserve!=='function'||!accountId||!sessionId||!['host','join'].includes(action))return {allowed:false};
 try{
  const result=await store.atomicReserve({accountId,sessionId,action,now},state=>{
   if(!state||state.stop!==false||state.metricsFresh!==true||!canReserveQuota(state.metrics))return null;
   if(action==='host'){
    if(!mayHostTraining(state.hostGrant,accountId,state.purpose,now)||!canHost(state.membership,now)||state.activeElsewhere!==false||state.hostBudgetAvailable!==true||!canReserveTransmission({...state,role:'host',minutes:LIMITS.durationMs/60000},now))return null;
    return {maxParticipants:LIMITS.participants,expiresAt:now+LIMITS.durationMs,warningAt:now+LIMITS.warningMs};
   }
   if(!canJoin(state,now))return null;
   const expiresAt=state.startedAt+LIMITS.durationMs;
   if(!canReserveTransmission({...state,role:'attendee',minutes:Math.ceil((expiresAt-now)/60000),monthlySessions:state.monthlyLessonsUsed,weeklySessions:state.weeklyLessonsUsed},now))return null;
   return {expiresAt};
  });
  if(result?.allowed!==true||!Number.isFinite(result.expiresAt)||result.expiresAt<=now||result.expiresAt>now+LIMITS.durationMs)return {allowed:false};
  return result;
 }catch{return {allowed:false};}
}
