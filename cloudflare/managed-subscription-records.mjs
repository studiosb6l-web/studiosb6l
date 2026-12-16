import {professionalAdmissionEvidenceSQL} from './professional-admission-policy.mjs';
import {loadActiveAmbassadorGrant} from './ambassador-entitlement-store.mjs';

export const FLOW = 'b6l-subscription';
export const stripeId = (value,prefix) => typeof value === 'string' && value.startsWith(prefix) &&
  value.length > prefix.length && /^[a-zA-Z0-9_]+$/.test(value) ? value : null;
export const reference = value => typeof value === 'string' ? value : value?.id;

const admission = `SELECT 1 FROM accounts a
  JOIN account_onboarding o ON o.account_id=a.id
  WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND a.role NOT IN ('owner','visitor')
  AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL AND ${professionalAdmissionEvidenceSQL}`;

export async function confirmedAdmission(db,accountId) {
  return !!await db.prepare(admission+' LIMIT 1').bind(accountId).first();
}

export async function canStartSubscription(env,accountId) {
  if (!await confirmedAdmission(env.DB,accountId) || await loadActiveAmbassadorGrant(env,accountId)) return false;
  const previous = await env.DB.prepare('SELECT 1 FROM paid_subscription_entitlements WHERE account_id=? LIMIT 1').bind(accountId).first();
  return !previous;
}

export async function reserveSubscription(db,accountId,interval,priceId,now) {
  const starts = Math.floor(now/1000);
  const expires = starts+45*60;
  await db.prepare(`INSERT INTO stripe_subscription_checkouts(account_id,attempt_id,interval,price_id,created_at,expires_at)
    SELECT ?,?,?,?,?,? WHERE EXISTS(${admission})
      AND NOT EXISTS(SELECT 1 FROM paid_subscription_entitlements WHERE account_id=?)
    ON CONFLICT(account_id) DO NOTHING`).bind(accountId,crypto.randomUUID(),interval,priceId,starts,expires,accountId,accountId).run();
  return db.prepare('SELECT * FROM stripe_subscription_checkouts WHERE account_id=? LIMIT 1').bind(accountId).first();
}

export function reservationByAttempt(db,attempt) {
  return db.prepare('SELECT * FROM stripe_subscription_checkouts WHERE attempt_id=? LIMIT 1').bind(attempt).first();
}

export async function bindSubscriptionCheckout(db,row,checkoutId,subscriptionId) {
  await db.prepare(`UPDATE stripe_subscription_checkouts SET checkout_id=?,provider_subscription_id=COALESCE(provider_subscription_id,?)
    WHERE account_id=? AND attempt_id=? AND (checkout_id IS NULL OR checkout_id=?)
      AND (provider_subscription_id IS NULL OR ? IS NULL OR provider_subscription_id=?)`)
    .bind(checkoutId,subscriptionId,row.account_id,row.attempt_id,checkoutId,subscriptionId,subscriptionId).run();
  const linked = await reservationByAttempt(db,row.attempt_id);
  return linked?.checkout_id===checkoutId && (!subscriptionId || linked.provider_subscription_id===subscriptionId);
}

export async function clearExpiredCheckout(db,row) {
  await db.prepare(`DELETE FROM stripe_subscription_checkouts WHERE account_id=? AND attempt_id=?
    AND checkout_id=? AND provider_subscription_id IS NULL`).bind(row.account_id,row.attempt_id,row.checkout_id).run();
}
