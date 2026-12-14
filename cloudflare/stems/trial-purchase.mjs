// Server-only Checkout policy for an isolated Mesa trial. This module is not a public route.
const DEFAULT_CENTS = 499;
const SAFE_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PRICE_ID = /^price_[a-zA-Z0-9]+$/;
const LIVE_CHECKOUT = 'https://checkout.stripe.com';

export function trialTrackPrice(env = {}) {
  const value = env.TRIAL_TRACK_PRICE_CENTS == null ? String(DEFAULT_CENTS) : String(env.TRIAL_TRACK_PRICE_CENTS);
  if (!/^[1-9][0-9]{2,5}$/.test(value)) return null;
  return { cents: Number(value), currency: 'eur' };
}

export function trialCheckoutConfigured(env = {}) {
  return env.TRIAL_CHECKOUT_SANDBOX === 'true'
    && env.DEPLOYMENT_ENV === 'sandbox'
    && env.STOP_SERVICE !== 'true'
    && /^rk_test_[A-Za-z0-9]+$/.test(env.TRIAL_STRIPE_RESTRICTED_KEY ?? '')
    && PRICE_ID.test(env.TRIAL_STRIPE_PRICE_ID ?? '')
    && Boolean(trialTrackPrice(env));
}

function sameJob(accountId, job) {
  return job?.state === 'ready'
    && typeof accountId === 'string' && SAFE_ID.test(accountId)
    && typeof job.id === 'string' && SAFE_ID.test(job.id)
    && job.accountId === accountId;
}

export async function beginTrialTrackCheckout(env, stripe, { accountId, job }) {
  // accountId must come from the Worker session, job from its own D1 row.
  if (!trialCheckoutConfigured(env) || !sameJob(accountId, job)) return null;
  const quote = trialTrackPrice(env);
  const price = await stripe.prices.retrieve(env.TRIAL_STRIPE_PRICE_ID);
  if (price?.id !== env.TRIAL_STRIPE_PRICE_ID || price.livemode !== false
    || price.active !== true || price.type !== 'one_time' || price.currency !== quote.currency
    || price.unit_amount !== quote.cents || price.billing_scheme !== 'per_unit' || price.transform_quantity) return null;
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [{ price: price.id, quantity: 1 }],
    integration_identifier: 'b6l_mesa_trial_fmqtzyda',
    client_reference_id: job.id,
    metadata: { b6l_action: 'mesa_trial_export', b6l_job: job.id, b6l_account: accountId },
    success_url: 'https://studiosb6l-artists-api.studiosb6l.workers.dev/estudio/stems/trial/',
    cancel_url: 'https://studiosb6l-artists-api.studiosb6l.workers.dev/estudio/stems/trial/'
  }, { idempotencyKey: 'b6l-mesa-trial-' + accountId + '-' + job.id + '-' + quote.cents });
  // This is a return value for a sandbox route, never proof that payment succeeded.
  let url;
  try { url = new URL(session?.url); } catch { return null; }
  return session?.livemode === false && url.origin === LIVE_CHECKOUT && !url.username && !url.password
    ? { id: session.id, url: url.href, ...quote } : null;
}

export function trialTrackPaymentReceipt(event, order) {
  // Call ONLY after verifying the Stripe webhook signature. `order` is the persisted
  // quote for exactly one ready job; changing the current price must not break old orders.
  const s = event?.data?.object;
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event?.type)
    || event.livemode !== false || !order || !SAFE_ID.test(order.jobId ?? '')
    || !SAFE_ID.test(order.accountId ?? '') || !Number.isSafeInteger(order.cents) || order.cents < 100
    || s?.object !== 'checkout.session' || s.livemode !== false || s.mode !== 'payment'
    || s.payment_status !== 'paid' || !s.id || s.id !== order.sessionId
    || s.amount_total !== order.cents || s.currency !== 'eur'
    || s.client_reference_id !== order.jobId || s.metadata?.b6l_action !== 'mesa_trial_export'
    || s.metadata.b6l_job !== order.jobId || s.metadata.b6l_account !== order.accountId) return null;
  // A D1 grant must use a unique order/session key and be committed idempotently.
  return { grantKey: s.id, accountId: order.accountId, jobId: order.jobId };
}
