import {firstSandboxSubscriptionProof} from './sandbox-subscription-proof.mjs';
import {persistRecurringEntitlement} from './recurring-entitlement-reconcile.mjs';

const sandboxOrigin='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const id=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&value.length>prefix.length?value:null;

// Internal first-payment adapter only. No HTTP route or billing flag is added by
// this module. The caller must pass the Stripe SDK for the isolated test account
// and the raw, bounded webhook body. Transient Stripe/D1 errors must be retried.
export async function applyInitialSandboxWebhook({stripe,env,origin,rawBody,signature,now=Date.now()}){
 const accountId=env?.SUBSCRIPTION_SANDBOX_ACCOUNT_ID;
 const secret=env?.SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET;
 const product=env?.SUBSCRIPTION_SANDBOX_PRODUCT;
 const month=env?.SUBSCRIPTION_SANDBOX_MONTH_PRICE,year=env?.SUBSCRIPTION_SANDBOX_YEAR_PRICE;
 if(origin!==sandboxOrigin||env?.STOP_SERVICE==='true'||env?.PREVIEW_ISOLATED==='true'||env?.SUBSCRIPTION_SANDBOX_ENABLED!=='true'||
    env?.SUBSCRIPTION_SANDBOX_DB_VERIFIED!=='true'||!env.DB||!stripe||
    !/^rk_test_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_KEY||'')||
    !/^[A-Za-z0-9_-]{16,80}$/.test(accountId||'')||!id(secret,'whsec_')||!id(product,'prod_')||
    !id(month,'price_')||!id(year,'price_')||month===year)return 'unavailable';
 if(typeof rawBody!=='string'||new TextEncoder().encode(rawBody).length>65536||
    typeof signature!=='string'||signature.length>4096||!Number.isSafeInteger(now))return 'invalid';
 let event;
 try{event=await stripe.webhooks.constructEventAsync(rawBody,signature,secret,300,undefined,now);}
 catch{return 'invalid';}
 if(event?.object!=='event'||event.livemode!==false||event.account||event.context)return 'ignored';
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return 'ignored';
 const eventCheckout=event.data?.object,sessionId=id(eventCheckout?.id,'cs_test_');
 const observedAt=event.created*1000;
 if(eventCheckout?.object!=='checkout.session'||!sessionId||!Number.isSafeInteger(event.created)||
    !Number.isSafeInteger(observedAt)||observedAt<=0||observedAt>now)return 'ignored';

 const checkout=await stripe.checkout.sessions.retrieve(sessionId);
 if(checkout?.id!==sessionId||checkout.livemode!==false||checkout.client_reference_id!==accountId||
    checkout.metadata?.flow!=='b6l-subscription-sandbox'||checkout.payment_status!=='paid'||
    !id(checkout.subscription,'sub_')||!id(checkout.invoice,'in_'))return 'ignored';
 const admission=await env.DB.prepare('SELECT 1 AS verified FROM accounts a JOIN account_onboarding o ON o.account_id=a.id JOIN payhip_admission_payments p ON p.account_id=a.id WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL LIMIT 1').bind(accountId).first();
 if(admission?.verified!==1)return 'ignored';
 const [subscription,invoice,invoicePayments]=await Promise.all([
   stripe.subscriptions.retrieve(checkout.subscription,{expand:['items.data.price.product']}),
   stripe.invoices.retrieve(checkout.invoice),
   stripe.invoicePayments.list({invoice:checkout.invoice,limit:2})
 ]);
 const priceProduct=subscription?.items?.data?.[0]?.price?.product;
 if(priceProduct?.id!==product||priceProduct.livemode!==false||priceProduct.active!==true)return 'ignored';
 const paymentId=id(invoicePayments?.data?.[0]?.payment?.payment_intent,'pi_');
 if(!paymentId||invoicePayments.data.length!==1||invoicePayments.has_more!==false)return 'ignored';
 const paymentIntent=await stripe.paymentIntents.retrieve(paymentId);
 const chargeId=id(paymentIntent?.latest_charge,'ch_');
 if(!chargeId)return 'ignored';
 const charge=await stripe.charges.retrieve(chargeId);
 const priceMap={[month]:{plan:'PRO_BUSINESS',interval:'month'},[year]:{plan:'PRO_BUSINESS',interval:'year'}};
 const proof=firstSandboxSubscriptionProof({checkout,subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified:true,priceMap},now);
 if(!proof||paymentIntent.id!==paymentId||charge.id!==chargeId)return 'ignored';
 return await persistRecurringEntitlement(env.DB,{...proof,observedAt},priceMap,now)?'applied':'unchanged';
}
