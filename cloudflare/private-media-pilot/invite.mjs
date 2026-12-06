import {createSessionToken, hashSessionToken, sessionCookie} from '../session-tokens.mjs';
import {loadPaidMembership} from '../paid-subscription-store.mjs';
import {loadActiveAmbassadorGrant} from '../ambassador-entitlement-store.mjs';

export const inviteDDL = `CREATE TABLE IF NOT EXISTS media_pilot_invites (
  token_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  expires_at INTEGER NOT NULL,
  redeemed_at INTEGER
) WITHOUT ROWID;`;

export async function redeemPilotInvite(code, env, now = Date.now()) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code)) return null;
  const accountId = env.PRIVATE_MEDIA_PILOT_ACCOUNT_ID;
  const [membership, ambassador, codeHash] = await Promise.all([
    loadPaidMembership(accountId, env, now),
    loadActiveAmbassadorGrant(env, accountId),
    hashSessionToken(code),
  ]);
  if (membership?.plan !== 'PRO_BUSINESS' || ambassador !== false) return null;
  const {token, hash} = await createSessionToken();
  const expires = now + 30 * 60 * 1000;
  // D1 serializes batches. Only the request that inserts its session can mark the code used.
  const [session] = await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO sessions (token_hash,user_id,role,verified,mfa_verified,disabled,expires_at)
      SELECT ?,a.id,a.role,1,0,0,? FROM media_pilot_invites i JOIN accounts a ON a.id=i.account_id
      WHERE i.token_hash=? AND i.account_id=? AND i.expires_at>? AND i.redeemed_at IS NULL
      AND a.verified=1 AND a.disabled=0 AND a.role IN ('artist','producer','promoter','venue','company','student')
      RETURNING user_id
    `).bind(hash, expires, codeHash, accountId, now),
    env.DB.prepare(`
      UPDATE media_pilot_invites SET redeemed_at=?
      WHERE token_hash=? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=?)
    `).bind(now, codeHash, hash, accountId),
  ]);
  return session.success && session.results?.[0]?.user_id === accountId ? sessionCookie(token) : null;
}
