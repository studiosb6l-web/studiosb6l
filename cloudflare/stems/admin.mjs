import {authorize} from '../authorization-policy.mjs';

export async function verifiedStudioOwner(session,env) {
  // Current platform's registered administrative role is "owner". No browser
  // role, header, plan claim or fixture credential may select this path.
  if(!env?.DB||env.OWNER_ADMIN_ENABLED!=='true'||!authorize(session,'admin:read'))return false;
  const row=await env.DB.prepare(`SELECT a.id FROM accounts a JOIN owner_mfa m ON m.account_id=a.id
    WHERE a.id=? AND a.role='owner' AND a.verified=1 AND a.disabled=0 LIMIT 1`).bind(session.userId).first();
  return row?.id===session.userId;
}
