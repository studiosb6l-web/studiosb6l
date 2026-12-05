const flow = 'b6l-subscription-sandbox';
const id = (value,prefix) => typeof value === 'string' && value.startsWith(prefix) && value.length > prefix.length ? value : null;
const accounts = new Set(['b6l-sandbox-fixture-01','b6l-sandbox-fixture-02']);
export const sandboxRevocationEvents = new Set([
  'customer.subscription.deleted','charge.refunded','charge.dispute.created'
]);

async function verifiedChargeRisk(stripe,event) {
  const subject = event.data?.object;
  const isRefund = event.type === 'charge.refunded';
  const expectedType = isRefund ? 'charge' : 'dispute';
  const chargeId = id(isRefund ? subject?.id : subject?.charge,'ch_');
  if (subject?.object !== expectedType || !chargeId) return null;
  const charge = await stripe.charges.retrieve(chargeId);
  const paymentIntentId = id(charge?.payment_intent,'pi_');
  if (charge?.id !== chargeId || charge.livemode !== false || !paymentIntentId || charge.paid !== true) return null;

  if (isRefund ? !(Number.isSafeInteger(charge.amount_refunded) && charge.amount_refunded > 0) : charge.disputed !== true) return null;
  const payments = await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:paymentIntentId},status:'paid',limit:2});
  const payment = payments?.data?.[0];
  const invoiceId = id(payment?.invoice,'in_');
  if (payments?.has_more !== false || payments.data?.length !== 1 || !invoiceId ||
      payment.livemode !== false || payment.status !== 'paid' ||
      payment.payment?.type !== 'payment_intent' || payment.payment.payment_intent !== paymentIntentId) return null;
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const subscriptionId = id(invoice?.parent?.subscription_details?.subscription,'sub_');
  if (invoice?.id !== invoiceId || invoice.livemode !== false || invoice.customer !== charge.customer ||
      invoice.parent?.type !== 'subscription_details' || !subscriptionId) return null;
  return {subscriptionId,customer:invoice.customer,status:isRefund?'refunded':'disputed'};
}

export async function sandboxRevocationSnapshot(stripe,event,{observedAt,product,priceMap}) {
  const cancellation = event.type === 'customer.subscription.deleted';
  const subject = event.data?.object;
  if (cancellation && (subject?.object !== 'subscription' || subject.metadata?.flow !== flow ||
      !accounts.has(subject.metadata?.account_id))) return null;
  const risk = cancellation
    ? {subscriptionId:id(subject.id,'sub_'),status:'canceled'}
    : await verifiedChargeRisk(stripe,event);
  if (!risk?.subscriptionId) return null;

  const subscription = await stripe.subscriptions.retrieve(risk.subscriptionId);
  const accountId = subscription?.metadata?.account_id;
  const price = subscription?.items?.data?.[0]?.price;
  if (subscription?.id !== risk.subscriptionId || subscription.object !== 'subscription' || subscription.livemode !== false ||
      subscription.metadata?.flow !== flow || !accounts.has(accountId) ||
      subscription.items?.has_more !== false || subscription.items.data?.length !== 1 ||
      !price || price.livemode !== false || price.product !== product || !Object.hasOwn(priceMap,price.id)) return null;
  if (cancellation) {
    if (subject.metadata.account_id !== accountId || subscription.status !== 'canceled' ||
        !Number.isSafeInteger(subscription.ended_at) || subscription.ended_at <= 0 ||
        subscription.ended_at*1000 > observedAt) return null;
  } else if (subscription.customer !== risk.customer) return null;
  return {accountId,subscriptionId:risk.subscriptionId,status:risk.status,observedAt};
}
