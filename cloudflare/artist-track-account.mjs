// Server-side account and membership lookup; never trust a client-supplied plan.
import {resolveSession} from './session-guard.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadProfessionalMembership} from './professional-membership.mjs';
import {effectivePlan} from './ambassador-session-policy.mjs';
export async function resolveArtistTrackAccount(request,env){
 if(!env?.DB||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true')return null;
 const session=await resolveSession(request,env);
 if(session?.role!=='artist'||!authorize(session,'profile:edit'))return null;
 const account=await env.DB.prepare('SELECT id,role,verified,disabled FROM accounts WHERE id=?').bind(session.userId).first();
 if(!account||account.role!=='artist'||account.verified!==1||account.disabled!==0)return null;
 const profile=await env.DB.prepare('SELECT id,blocked FROM professional_profiles WHERE account_id=?').bind(session.userId).first();
 if(!profile||profile.blocked!==0)return null;
 const plan=effectivePlan(await loadProfessionalMembership(session.userId,env));
 return {accountId:session.userId,profileId:profile.id,limit:plan==='PRO'||plan==='PRO_BUSINESS'?49:5};
}
