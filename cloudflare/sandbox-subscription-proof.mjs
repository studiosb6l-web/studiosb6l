import {verifiedRecurringPrice} from './recurring-price-policy.mjs';

const flow='b6l-subscription-sandbox';
const key=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&value.length>prefix.length;
const ref=value=>typeof value==='string'?value:value?.id;

// Provider records must be independently read from the isolated Stripe account.
export function firstSandboxSubscriptionProof(evidence={},now=Date.now()){
 const {checkout,subscription,invoice,accountId}=evidence;
 if(checkout?.object!=='checkout.session'||checkout.livemode!==false||!key(checkout.id,'cs_test_')||
    checkout.mode!=='subscription'||checkout.status!=='complete'||checkout.payment_status!=='paid'||
    checkout.currency!=='eur'||checkout.client_reference_id!==accountId||checkout.metadata?.flow!==flow||
    ref(checkout.subscription)!==subscription?.id||ref(checkout.invoice)!==invoice?.id||
    ref(checkout.customer)!==ref(subscription?.customer)||checkout.amount_total!==invoice?.amount_paid)return null;
 const proof=paidSandboxInvoice(evidence,'subscription_create',now);
 return proof&&checkout.amount_subtotal===proof.price.unit_amount?proof:null;
}

export function renewalSandboxSubscriptionProof(evidence={},now=Date.now()){
 const proof=paidSandboxInvoice(evidence,'subscription_cycle',now);
 if(!proof)return null;
 const {subscription,invoice}=evidence;
 const item=subscription.items.data[0],line=invoice.lines?.data?.[0];
 const details=line?.parent?.subscription_item_details;
 if(invoice.lines?.has_more!==false||invoice.lines.data?.length!==1||
    line?.parent?.type!=='subscription_item_details'||details?.proration!==false||
    ref(details.subscription_item)!==item.id||ref(line.pricing?.price_details?.price)!==proof.price.id||
    line.period?.start!==item.current_period_start||line.period?.end!==item.current_period_end||
    !Number.isSafeInteger(line.period?.start)||line.period.start>=line.period.end)return null;
 return proof;
}

function paidSandboxInvoice({subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified,priceMap},billingReason,now){
 if(!Number.isSafeInteger(now)||now<1||typeof accountId!=='string'||!accountId||admissionVerified!==true)return null;
 if(subscription?.object!=='subscription'||subscription.livemode!==false||!key(subscription.id,'sub_')||
    subscription.status!=='active'||subscription.metadata?.flow!==flow||
    subscription.metadata?.account_id!==accountId||subscription.items?.has_more!==false||subscription.items?.data?.length!==1)return null;
 const item=subscription.items.data[0], price=item?.price;
 const approved=verifiedRecurringPrice(price,priceMap);
 if(!['PRO_BUSINESS','MASTER_PRO'].includes(approved?.plan)||price.livemode!==false||price.billing_scheme!=='per_unit'||price.transform_quantity||
    item.quantity!==1)return null;
 const customer=ref(subscription.customer);
 if(!key(customer,'cus_')||ref(invoice?.customer)!==customer)return null;
 if(invoice?.object!=='invoice'||invoice.livemode!==false||!key(invoice.id,'in_')||
    ref(subscription.latest_invoice)!==invoice.id||
    invoice.parent?.type!=='subscription_details'||ref(invoice.parent.subscription_details?.subscription)!==subscription.id||
    invoice.billing_reason!==billingReason||invoice.status!=='paid'||invoice.currency!=='eur'||
    !Number.isSafeInteger(invoice.amount_paid)||invoice.amount_paid<approved.amount||invoice.amount_remaining!==0)return null;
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
