import {verifiedRecurringPrice} from './recurring-price-policy.mjs';
import {FLOW,reference,stripeId} from './managed-subscription-records.mjs';

export function subscriptionMatchesReservation(subscription,row,config,{allowArchived=false}={}) {
  const item=subscription?.items?.data?.[0], price=item?.price;
  const approved=verifiedRecurringPrice(allowArchived&&price?{...price,active:true}:price,config.prices);
  return subscription?.object==='subscription' && subscription.livemode===true &&
    stripeId(subscription.id,'sub_') && (!row.provider_subscription_id || subscription.id===row.provider_subscription_id) &&
    subscription.metadata?.flow===FLOW && subscription.metadata?.account_id===row.account_id &&
    subscription.metadata?.attempt_id===row.attempt_id &&
    subscription.items?.has_more===false && subscription.items.data?.length===1 && item.quantity===1 &&
    approved?.interval===row.interval && price.id===row.price_id && price.livemode===true &&
    price.billing_scheme==='per_unit' && !price.transform_quantity && price.tax_behavior==='inclusive' &&
    reference(price.product)===config.prices[row.price_id]?.productId;
}

export async function verifiedManagedInvoice(stripe,subscription,invoice,row,config,reason,now) {
  if (!subscriptionMatchesReservation(subscription,row,config) || subscription.status!=='active') return null;
  const item=subscription.items.data[0], expected=verifiedRecurringPrice(item.price,config.prices);
  const customer=reference(subscription.customer);
  if (!stripeId(customer,'cus_') || invoice?.object!=='invoice' || !stripeId(invoice.id,'in_') ||
      invoice.livemode!==true || invoice.issuer?.type!=='stripe' || invoice.billing_reason!==reason ||
      invoice.status!=='paid' || invoice.currency!=='eur' || reference(invoice.customer)!==customer ||
      reference(subscription.latest_invoice)!==invoice.id || invoice.parent?.type!=='subscription_details' ||
      reference(invoice.parent.subscription_details?.subscription)!==subscription.id ||
      invoice.amount_remaining!==0 || !Number.isSafeInteger(invoice.amount_paid) || invoice.amount_paid!==expected.amount) return null;
  if (reason==='subscription_cycle') {
    const line=invoice.lines?.data?.[0],details=line?.parent?.subscription_item_details;
    if (invoice.lines?.has_more!==false || invoice.lines.data?.length!==1 ||
        line?.parent?.type!=='subscription_item_details' || details?.proration!==false ||
        reference(details.subscription_item)!==item.id || reference(line.pricing?.price_details?.price)!==item.price.id ||
        line.period?.start!==item.current_period_start || line.period?.end!==item.current_period_end ||
        !Number.isSafeInteger(line.period?.start) || line.period.start>=line.period.end) return null;
  }
  const allocations=await stripe.invoicePayments.list({invoice:invoice.id,limit:2});
  const payment=allocations?.data?.[0];
  const intentId=stripeId(payment?.payment?.payment_intent,'pi_');
  if (allocations?.has_more!==false || allocations.data?.length!==1 || payment?.object!=='invoice_payment' ||
      payment.livemode!==true || reference(payment.invoice)!==invoice.id || payment.status!=='paid' ||
      payment.currency!=='eur' || payment.amount_paid!==invoice.amount_paid ||
      payment.payment?.type!=='payment_intent' || !intentId) return null;
  const intent=await stripe.paymentIntents.retrieve(intentId);
  const chargeId=stripeId(intent?.latest_charge,'ch_');
  if (intent?.id!==intentId || intent.livemode!==true || intent.status!=='succeeded' ||
      intent.currency!=='eur' || reference(intent.customer)!==customer || intent.amount_received!==invoice.amount_paid || !chargeId) return null;
  const charge=await stripe.charges.retrieve(chargeId);
  if (charge?.id!==chargeId || charge.livemode!==true || reference(charge.payment_intent)!==intentId ||
      charge.status!=='succeeded' || charge.currency!=='eur' || charge.paid!==true || charge.captured!==true ||
      charge.amount_captured!==invoice.amount_paid || charge.refunded!==false || charge.amount_refunded!==0 ||
      charge.disputed!==false) return null;
  const paidUntil=item.current_period_end*1000;
  if (!Number.isSafeInteger(item.current_period_end) || !Number.isSafeInteger(paidUntil) || paidUntil<=now) return null;
  return {subscriptionId:subscription.id,accountId:row.account_id,status:'active',invoicePaid:true,admissionVerified:true,paidUntil,plan:expected.plan,price:item.price};
}
