import {renewalSandboxSubscriptionProof} from './sandbox-subscription-proof.mjs';

const id = (value,prefix) => typeof value === 'string' && value.startsWith(prefix) && value.length > prefix.length ? value : null;

export async function applySandboxRenewal({stripe,db,event,accountId,product,priceMap,observedAt,now,managed=false}) {
  const subject = event.data?.object;
  const invoiceId = id(subject?.id,'in_');
  if (subject?.object !== 'invoice' || !invoiceId || subject.billing_reason !== 'subscription_cycle') return 'ignored';
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const subscriptionId = id(invoice?.parent?.subscription_details?.subscription,'sub_');
  if (invoice?.id !== invoiceId || invoice.livemode !== false || !subscriptionId || (managed && invoice.issuer?.type !== 'stripe')) return 'ignored';
  const membership = await db.prepare(`SELECT 1 AS verified FROM paid_subscription_entitlements e
    JOIN accounts a ON a.id=e.account_id JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id
    WHERE e.account_id=? AND e.provider_subscription_id=? AND e.plan='PRO_BUSINESS' AND e.revoked_at IS NULL
      AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL
    LIMIT 1`).bind(accountId,subscriptionId).first();
  if (membership?.verified !== 1) return 'ignored';

  const [subscription,invoicePayments] = await Promise.all([
    stripe.subscriptions.retrieve(subscriptionId,{expand:['items.data.price.product']}),
    stripe.invoicePayments.list({invoice:invoiceId,limit:2})
  ]);
  const priceProduct = subscription?.items?.data?.[0]?.price?.product;
  if (subscription?.id !== subscriptionId || priceProduct?.id !== product ||
      priceProduct.livemode !== false || priceProduct.active !== true) return 'ignored';
  const paymentId = id(invoicePayments?.data?.[0]?.payment?.payment_intent,'pi_');
  if (!paymentId || invoicePayments.data.length !== 1 || invoicePayments.has_more !== false) return 'ignored';
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentId);
  const chargeId = id(paymentIntent?.latest_charge,'ch_');
  if (paymentIntent?.id !== paymentId || !chargeId) return 'ignored';
  const charge = await stripe.charges.retrieve(chargeId);
  const proof = renewalSandboxSubscriptionProof({subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified:true,priceMap},now);
  if (!proof || charge?.id !== chargeId || proof.paidUntil <= observedAt) return 'ignored';

  // This conditional UPDATE cannot create or reinstate a revoked membership.
  const result = await db.prepare(`UPDATE paid_subscription_entitlements SET verified_at=?,paid_until=?
    WHERE account_id=? AND provider_subscription_id=? AND plan='PRO_BUSINESS' AND revoked_at IS NULL AND verified_at<? AND paid_until<?
      AND NOT EXISTS(SELECT 1 FROM paid_subscription_revocations r WHERE r.provider_subscription_id=?)
      AND EXISTS(SELECT 1 FROM accounts a JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id
        WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL)`)
    .bind(observedAt,proof.paidUntil,accountId,subscriptionId,observedAt,proof.paidUntil,subscriptionId,accountId).run();
  return Number(result.meta?.changes)===1?'applied':'unchanged';
}
