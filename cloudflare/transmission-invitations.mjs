import {canAttend,canHost,LIMITS} from './ambassador-session-policy.mjs';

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

// Read inside the same transaction that writes a new nominal invitation.
export async function monthlyTransmissionInvitations(db,accountId,now=Date.now()){
 if(!db?.prepare||typeof accountId!=='string'||!accountId||!Number.isSafeInteger(now)||now<0)throw new TypeError('Invalid invitation quota subject');
 const row=await db.prepare(`SELECT COUNT(*) AS used FROM transmission_invitations
 WHERE account_id=? AND created_at>=unixepoch(?/1000,'unixepoch','start of month')*1000
 AND created_at<=?`).bind(accountId,now,now).first();
 if(!row||!Number.isSafeInteger(row.used)||row.used<0)throw new Error('Invitation quota unavailable');
 return row.used;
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
    ||!canHost(state.hostMembership,now)||!canAttend(state.recipientMembership,now)
    ||!Number.isSafeInteger(state.monthlyInvitationsUsed)||state.monthlyInvitationsUsed<0
    ||state.monthlyInvitationsUsed>=LIMITS.monthlyLessons)return null;
   return {sessionId,accountId:recipientAccountId,createdAt:now,revokedAt:null};
  });
  return {allowed:result?.allowed===true};
 }catch{return {allowed:false};}
}
