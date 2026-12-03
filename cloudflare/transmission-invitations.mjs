import {canAttend,canHost} from './ambassador-session-policy.mjs';

// This grant is loaded by the store from private, founder-managed records.
export function mayHostTraining(grant,accountId,purpose,now){
 return grant?.accountId===accountId&&['teacher','trainer'].includes(grant.kind)
  &&['lesson','training'].includes(purpose)&&Number.isSafeInteger(grant.approvedAt)
  &&grant.approvedAt>0&&grant.approvedAt<=now&&grant.revokedAt===null;
}

export function holdsRoomInvitation(invite,accountId,sessionId,now){
 return invite?.accountId===accountId&&invite?.sessionId===sessionId
  &&Number.isSafeInteger(invite.createdAt)&&invite.createdAt>=0&&invite.createdAt<=now
  &&invite.revokedAt===null;
}

// The authenticated route derives actorAccountId from the server session (not supplied
// by the caller). The transaction must load room, grant and memberships from storage,
// apply the predicate, and write exactly that room/account pair atomically.
export async function grantRoomInvitation({store,actorAccountId,recipientAccountId,sessionId,now=Date.now()}){
 if(typeof store?.atomicInvite!=='function'||![actorAccountId,recipientAccountId,sessionId].every(v=>typeof v==='string'&&v.length>0)
 ||actorAccountId===recipientAccountId||!Number.isSafeInteger(now)||now<0)return {allowed:false};
 try{
  const result=await store.atomicInvite({actorAccountId,recipientAccountId,sessionId,now},state=>{
   const room=state?.room;
   if(state?.stop!==false||room?.id!==sessionId||room?.hostAccountId!==actorAccountId
    ||room.closedAt!==null||!Number.isSafeInteger(room.expiresAt)||room.expiresAt<=now
    ||!mayHostTraining(state.hostGrant,actorAccountId,room.purpose,now)
    ||!canHost(state.hostMembership,now)||!canAttend(state.recipientMembership,now))return null;
   return {sessionId,accountId:recipientAccountId,createdAt:now,revokedAt:null};
  });
  return {allowed:result?.allowed===true};
 }catch{return {allowed:false};}
}
