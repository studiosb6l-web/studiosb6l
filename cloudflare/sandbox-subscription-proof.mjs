import {verifiedRecurringPrice} from './recurring-price-policy.mjs';

const flow='b6l-subscription-sandbox';
const key=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&value.length>prefix.length;
const ref=value=>typeof value==='string'?value:value?.id;

// Internal, side-effect-free proof for the initial payment only. Call only with
// objects independently retrieved from Stripe in the isolated sandbox and a
// server-validated synthetic account/admission. Never accept these objects or
// a success redirect as evidence from a client or a webhook body.
export function firstSandboxSubscriptionProof({checkout,subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified,priceMap}={},now=Date.now()){
 if(!Number.isSafeInteger(now)||now<1||typeof accountId!=='string'||!accountId||admissionVerified!==true)return null;
 if(checkout?.object!=='checkout.session'||checkout.livemode!==false||!key(checkout.id,'cs_test_')||
    checkout.mode!=='subscription'||checkout.status!=='complete'||checkout.payment_status!=='paid'||
    checkout.currency!=='eur'||checkout.client_reference_id!==accountId||checkout.metadata?.flow!==flow)return null;
 if(subscription?.object!=='subscription'||subscription.livemode!==false||!key(subscription.id,'sub_')||
    ref(checkout.subscription)!==subscription.id||subscription.status!=='active'||subscription.metadata?.flow!==flow||
    subscription.metadata?.account_id!==accountId||subscription.items?.has_more!==false||subscription.items?.data?.length!==1)return null;
 const item=subscription.items.data[0], price=item?.price;
 const approved=verifiedRecurringPrice(price,priceMap);
 if(!['PRO','PRO_BUSINESS','MASTER_PRO'].includes(approved?.plan)||price.livemode!==false||price.billing_scheme!=='per_unit'||price.transform_quantity||
    item.quantity!==1||checkout.amount_subtotal!==approved.amount)return null;
 const customer=ref(checkout.customer);
 if(!key(customer,'cus_')||ref(subscription.customer)!==customer||ref(invoice?.customer)!==customer)return null;
 if(invoice?.object!=='invoice'||invoice.livemode!==false||!key(invoice.id,'in_')||
    ref(checkout.invoice)!==invoice.id||ref(subscription.latest_invoice)!==invoice.id||
    invoice.parent?.type!=='subscription_details'||ref(invoice.parent.subscription_details?.subscription)!==subscription.id||
    invoice.billing_reason!=='subscription_create'||invoice.status!=='paid'||invoice.currency!=='eur'||
    !Number.isSafeInteger(invoice.amount_paid)||invoice.amount_paid<approved.amount||invoice.amount_remaining!==0||
    checkout.amount_total!==invoice.amount_paid)return null;
 const payment=invoicePayments?.data?.[0];
 if(invoicePayments?.has_more!==false||invoicePayments.data?.length!==1||
    payment?.object!=='invoice_payment'||payment.livemode!==false||
    ref(payment.invoice)!==invoice.id||payment.status!=='paid'||payment.currency!=='eur'||
    payment.amount_paid!==invoice.amount_paid||payment.payment?.type!=='payment_intent'||
    !key(paymentIntent?.id,'pi_')||ref(payment.payment.payment_intent)!==paymentIntent.id||
    paymentIntent.livemode!==false||paymentIntent.status!=='succeeded'||paymentIntent.currency!=='eur'||
    ref(paymentIntent.customer)!==customer||paymentIntent.amount_received!==invoice.amount_paid)return null;
 if(!key(charge?.id,'ch_')||ref(paymentIntent.latest_charge)!==charge.id||ref(charge.payment_intent)!==paymentIntent.id||
    charge.livemode!==false||charge.status!=='succeeded'||charge.currency!=='eur'||charge.paid!==true||
    charge.captured!==true||charge.amount_captured!==invoice.amount_paid||charge.refunded!==false||
    charge.amount_refunded!==0||charge.disputed!==false)return null;
 const paidUntil=item.current_period_end*1000;
 if(!Number.isSafeInteger(item.current_period_end)||!Number.isSafeInteger(paidUntil)||paidUntil<=now)return null;
 return {subscriptionId:subscription.id,accountId,observedAt:now,status:'active',invoicePaid:true,admissionVerified:true,paidUntil,price};
}
