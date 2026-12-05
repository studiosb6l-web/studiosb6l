// Server-only authorization seam. The staging entry calls it with an HttpOnly
// account session after validating the exact host and checking the limiter.
import {authorize} from './authorization-policy.mjs';
import {resolveSession} from './session-guard.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {loadActiveAmbassadorGrant} from './ambassador-entitlement-store.mjs';

/**
 * Return the verified account ID for a private Label request or null.
 * The trusted Worker must enforce origin, rate and reply/cache controls.
 * This only verifies access. It never reserves a use or starts capture.
 */
export async function resolveLabelRecordingAccess(request, env) {
  // The ambassador store also returns false when its flag is off. In that case
  // it has not verified the absence of a grant, so do not open the studio.
  if (env?.LABEL_RECORDING_GATE_ENABLED !== 'true' ||
      env.PAID_SUBSCRIPTIONS_VERIFIED !== 'true' ||
      env.AMBASSADOR_ENABLED !== 'true' ||
      env.STOP_SERVICE !== 'false' ||
      env.PREVIEW_ISOLATED === 'true' ||
      !env.DB) return null;
  try {
    const session = await resolveSession(request, env);
    if (!authorize(session, 'profile:read') || session.role === 'owner' ||
        typeof session.userId !== 'string' || !session.userId) return null;
    const [membership, ambassadorActive] = await Promise.all([
      loadPaidMembership(session.userId, env),
      loadActiveAmbassadorGrant(env, session.userId),
    ]);
    if (ambassadorActive !== false || membership?.plan !== 'PRO_BUSINESS' ||
        membership.paymentVerified !== true || membership.disabled !== false ||
        !authorize(session, 'profile:read') || membership.paidUntil <= Date.now()) return null;
    return session.userId;
  } catch {
    // Missing D1 schema/binding, invalid input and failed status lookups deny.
    return null;
  }
}
