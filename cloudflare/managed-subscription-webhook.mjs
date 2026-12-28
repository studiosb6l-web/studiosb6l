import {professionalAdmissionEvidenceSQL} from './professional-admission-policy.mjs';
import {sessionMatchesReservation} from './managed-subscription-checkout.mjs';
import {subscriptionMatchesReservation,verifiedManagedInvoice} from './managed-subscription-invoice.mjs';
import {bindSubscriptionCheckout,clearExpiredCheckout,confirmedAdmission,FLOW,reference,reservationByAttempt,stripeId} from './managed-subscription-records.mjs';

const initialEvents=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded']);
const riskEvents=new Set(['customer.subscription.deleted','charge.refunded','charge.dispute.created']);
const attemptId=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)?value:null;

async function grantInitialAccess(db,proof,row,observedAt) {
  // The attempt must still belong to the same account. A revocation marker is
  // terminal for this provider subscription, even if an old success replays.
  await db.prepare(`INSERT INTO paid_subscription_entitlements(account_id,provider_subscription_id,plan,verified_at,paid_until,revoked_at)
    SELECT ?,?,?,?,?,NULL
    WHERE EXISTS(SELECT 1 FROM stripe_subscription_checkouts c JOIN accounts a ON a.id=c.account_id
      JOIN account_onboarding o ON o.account_id=a.id
      WHERE c.account_id=? AND c.attempt_id=? AND c.provider_subscription_id=?
        AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL AND ${professionalAdmissionEvidenceSQL})
    AND NOT EXISTS(SELECT 1 FROM paid_subscription_revocations WHERE provider_subscription_id=?)
    ON CONFLICT(account_id) DO NOTHING`)
    .bind(row.account_id,proof.subscriptionId,proof.plan,observedAt,proof.paidUntil,row.account_id,row.attempt_id,proof.subscriptionId,proof.subscriptionId).run();
}

async function verifyBusinessAccess(db,proof,row,invoice,report) {
  if (proof.plan!=='PRO_BUSINESS'||typeof report!=='function') return;
  try {
    const state=await db.prepare(`SELECT
      EXISTS(SELECT 1 FROM paid_subscription_revocations WHERE provider_subscription_id=?) AS provider_revoked,
      EXISTS(SELECT 1 FROM paid_subscription_entitlements WHERE account_id=? AND provider_subscription_id=? AND revoked_at IS NOT NULL) AS access_revoked,
      EXISTS(SELECT 1 FROM paid_subscription_entitlements WHERE account_id=? AND provider_subscription_id=? AND plan=? AND revoked_at IS NULL AND paid_until>=?) AS access_confirmed`)
      .bind(proof.subscriptionId,row.account_id,proof.subscriptionId,row.account_id,proof.subscriptionId,proof.plan,proof.paidUntil).first();
    if (state?.provider_revoked || state?.access_revoked || state?.access_confirmed || !await confirmedAdmission(db,row.account_id)) return;
  } catch {
    // Reconciliation status is uncertain, not necessarily absent. Alert for operator review,
    // without changing the existing webhook response or exposing database errors.
  }
  await reportBusinessIncident(proof,invoice,report);
}

async function reportBusinessIncident(proof,invoice,report) {
  if (proof.plan==='PRO_BUSINESS'&&typeof report==='function') {
    try { await report(invoice); } catch { /* never change payment handling due to alert failure */ }
  }
}

async function applyFirstPayment(stripe,db,event,config,now,report) {
  const subject=event.data?.object;
  const checkoutId=stripeId(subject?.id,'cs_live_');
  const attempt=attemptId(subject?.metadata?.attempt_id);
  if (!checkoutId||subject.object!=='checkout.session'||subject.metadata?.flow!==FLOW||!attempt) return;
  const row=await reservationByAttempt(db,attempt);
  if (!row||(row.checkout_id&&row.checkout_id!==checkoutId)||!await confirmedAdmission(db,row.account_id)) return;

  const checkout=await stripe.checkout.sessions.retrieve(checkoutId);
  const subscriptionId=stripeId(reference(checkout?.subscription),'sub_');
  const invoiceId=stripeId(reference(checkout?.invoice),'in_');
  if (checkout?.id!==checkoutId||checkout.status!=='complete'||checkout.payment_status!=='paid'||
      !subscriptionId||!invoiceId) return;
  const [subscription,invoice]=await Promise.all([
    stripe.subscriptions.retrieve(subscriptionId),stripe.invoices.retrieve(invoiceId)
  ]);
  if (subscription?.id!==subscriptionId||invoice?.id!==invoiceId||!reference(checkout.customer)||
      reference(checkout.customer)!==reference(subscription.customer)||
      !sessionMatchesReservation(checkout,row,{...config,priceObject:subscription.items?.data?.[0]?.price})) return;
  const proof=await verifiedManagedInvoice(stripe,subscription,invoice,row,config,'subscription_create',now);
  if (!proof || proof.paidUntil<=event.created*1000) return;
  try {
    if (!await bindSubscriptionCheckout(db,row,checkoutId,subscriptionId)) throw new Error('Stripe subscription binding changed');
    await grantInitialAccess(db,proof,row,event.created*1000);
  } catch (error) {
    await reportBusinessIncident(proof,invoiceId,report);
    throw error; // Existing webhook response still lets Stripe retry a failed write.
  }
  await verifyBusinessAccess(db,proof,row,invoiceId,report);
}

async function applyRenewal(stripe,db,event,config,now,report) {
  const subject=event.data?.object;
  const invoiceId=stripeId(subject?.id,'in_');
  if (subject?.object!=='invoice'||subject.billing_reason!=='subscription_cycle'||!invoiceId) return;
  const invoice=await stripe.invoices.retrieve(invoiceId);
  const subscriptionId=stripeId(reference(invoice?.parent?.subscription_details?.subscription),'sub_');
  if (invoice?.id!==invoiceId||invoice.livemode!==true||!subscriptionId) return;
  const subscription=await stripe.subscriptions.retrieve(subscriptionId);
  const attempt=attemptId(subscription?.metadata?.attempt_id);
  if (subscription?.id!==subscriptionId||subscription.metadata?.flow!==FLOW||!attempt) return;
  const row=await reservationByAttempt(db,attempt);
  if (!row||row.provider_subscription_id!==subscriptionId||!await confirmedAdmission(db,row.account_id)) return;
  const proof=await verifiedManagedInvoice(stripe,subscription,invoice,row,config,'subscription_cycle',now);
  const observedAt=event.created*1000;
  if (!proof||proof.paidUntil<=observedAt) return;
  try {
    await db.prepare(`UPDATE paid_subscription_entitlements SET verified_at=?,paid_until=?
    WHERE account_id=? AND provider_subscription_id=? AND plan=? AND revoked_at IS NULL AND verified_at<? AND paid_until<?
      AND NOT EXISTS(SELECT 1 FROM paid_subscription_revocations WHERE provider_subscription_id=?)
      AND EXISTS(SELECT 1 FROM accounts a JOIN account_onboarding o ON o.account_id=a.id
        WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL AND ${professionalAdmissionEvidenceSQL})`)
      .bind(observedAt,proof.paidUntil,row.account_id,subscriptionId,proof.plan,observedAt,proof.paidUntil,subscriptionId,row.account_id).run();
  } catch (error) {
    await reportBusinessIncident(proof,invoiceId,report);
    throw error;
  }
  await verifyBusinessAccess(db,proof,row,invoiceId,report);
}

async function riskInvoice(stripe,event) {
  const subject=event.data?.object;
  const isRefund=event.type==='charge.refunded';
  const chargeId=stripeId(isRefund?subject?.id:reference(subject?.charge),'ch_');
  if (subject?.object!==(isRefund?'charge':'dispute')||!chargeId) return null;
  const charge=await stripe.charges.retrieve(chargeId);
  const intent=stripeId(reference(charge?.payment_intent),'pi_');
  if (charge?.id!==chargeId||charge.livemode!==true||charge.paid!==true||!intent) return null;
  if (isRefund ? !(charge.refunded===true&&charge.amount_captured>0&&charge.amount_refunded>=charge.amount_captured) : charge.disputed!==true) return null;
  const allocations=await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:intent},status:'paid',limit:2});
  const allocation=allocations?.data?.[0];
  const invoiceId=stripeId(reference(allocation?.invoice),'in_');
  if (allocations?.has_more!==false||allocations.data.length!==1||allocation?.object!=='invoice_payment'||
      allocation.livemode!==true||allocation.status!=='paid'||allocation.payment?.type!=='payment_intent'||
      reference(allocation.payment.payment_intent)!==intent||!invoiceId) return null;
  const invoice=await stripe.invoices.retrieve(invoiceId);
  if (invoice?.id!==invoiceId||invoice.livemode!==true||invoice.issuer?.type!=='stripe'||invoice.status!=='paid'||
      invoice.parent?.type!=='subscription_details'||reference(invoice.customer)!==reference(charge.customer)) return null;
  return invoice;
}

async function applyRevocation(stripe,db,event,config) {
  const subject=event.data?.object;
  const cancellation=event.type==='customer.subscription.deleted';
  if (cancellation&&(subject?.object!=='subscription'||subject.metadata?.flow!==FLOW)) return;
  const invoice=cancellation?null:await riskInvoice(stripe,event);
  const subscriptionId=stripeId(cancellation?subject?.id:reference(invoice?.parent?.subscription_details?.subscription),'sub_');
  if (!subscriptionId) return;
  const subscription=await stripe.subscriptions.retrieve(subscriptionId);
  const attempt=attemptId(subscription?.metadata?.attempt_id);
  if (subscription?.id!==subscriptionId||subscription.metadata?.flow!==FLOW||!attempt) return;
  const row=await reservationByAttempt(db,attempt);
  if (!row||!subscriptionMatchesReservation(subscription,row,config,{allowArchived:true})) return;
  if (cancellation&&(subscription.status!=='canceled'||!Number.isSafeInteger(subscription.ended_at)||
      subscription.ended_at<=0||subscription.ended_at>event.created)) return;
  if (invoice&&reference(invoice.customer)!==reference(subscription.customer)) return;
  if (event.type==='charge.refunded'&&reference(subscription.latest_invoice)!==invoice.id) return;
  const observedAt=event.created*1000;
  await db.batch([
    db.prepare(`INSERT INTO paid_subscription_revocations(provider_subscription_id,account_id,observed_at) VALUES(?,?,?)
      ON CONFLICT(provider_subscription_id) DO UPDATE SET observed_at=excluded.observed_at
      WHERE account_id=excluded.account_id AND observed_at<excluded.observed_at`).bind(subscriptionId,row.account_id,observedAt),
    db.prepare(`UPDATE paid_subscription_entitlements SET revoked_at=?
      WHERE account_id=? AND provider_subscription_id=? AND (revoked_at IS NULL OR revoked_at<?)`)
      .bind(observedAt,row.account_id,subscriptionId,observedAt)
  ]);
}

async function releaseExpiredReservation(stripe,db,event) {
  const subject=event.data?.object;
  const checkoutId=stripeId(subject?.id,'cs_live_');
  const attempt=attemptId(subject?.metadata?.attempt_id);
  if (!checkoutId||subject.object!=='checkout.session'||subject.metadata?.flow!==FLOW||!attempt) return;
  const row=await reservationByAttempt(db,attempt);
  if (!row||row.provider_subscription_id||(row.checkout_id&&row.checkout_id!==checkoutId)) return;
  const checkout=await stripe.checkout.sessions.retrieve(checkoutId);
  if (checkout?.id!==checkoutId||checkout.object!=='checkout.session'||checkout.livemode!==true||
      checkout.mode!=='subscription'||checkout.managed_payments?.enabled!==true||
      checkout.status!=='expired'||checkout.payment_status!=='unpaid'||checkout.subscription||
      checkout.client_reference_id!==row.account_id||checkout.metadata?.flow!==FLOW||
      checkout.metadata?.attempt_id!==row.attempt_id||checkout.metadata?.price_id!==row.price_id||
      checkout.expires_at!==row.expires_at) return;
  if (!await bindSubscriptionCheckout(db,row,checkoutId,null)) return;
  await clearExpiredCheckout(db,{...row,checkout_id:checkoutId});
}

export async function reconcileManagedSubscription(stripe,db,event,config,now,report) {
  if (initialEvents.has(event.type)) return applyFirstPayment(stripe,db,event,config,now,report);
  if (event.type==='checkout.session.expired') return releaseExpiredReservation(stripe,db,event);
  if (event.type==='invoice.paid') return applyRenewal(stripe,db,event,config,now,report);
  if (riskEvents.has(event.type)) return applyRevocation(stripe,db,event,config);
}
