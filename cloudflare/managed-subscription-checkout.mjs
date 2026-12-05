import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {verifiedRecurringPrice} from './recurring-price-policy.mjs';
import {bindSubscriptionCheckout,clearExpiredCheckout,FLOW,reference,reserveSubscription,stripeId} from './managed-subscription-records.mjs';

export const MONTH_OR_YEAR = new Set(['month','year']);

export function sessionMatchesReservation(session,row,config) {
  const expected=verifiedRecurringPrice(config.priceObjects[row.interval],config.prices);
  return !!expected && session?.object==='checkout.session' && stripeId(session.id,'cs_live_') &&
    session.livemode===true && session.mode==='subscription' && session.managed_payments?.enabled===true &&
    session.currency==='eur' && session.amount_subtotal===expected.amount &&
    session.amount_total===expected.amount && session.expires_at===row.expires_at &&
    session.client_reference_id===row.account_id && session.metadata?.flow===FLOW &&
    session.metadata?.attempt_id===row.attempt_id && session.metadata?.price_id===row.price_id;
}

async function verifiedPrice(stripe,config,interval) {
  const id=config.priceIds[interval];
  const price=await stripe.prices.retrieve(id,{expand:['product']});
  const approved=verifiedRecurringPrice(price,config.prices);
  const product=price?.product;
  if (price?.id!==id || price.livemode!==true || price.tax_behavior!=='inclusive' ||
      price.billing_scheme!=='per_unit' || price.transform_quantity || approved?.interval!==interval ||
      product?.id!==config.productId || product.livemode!==true || product.active!==true ||
      reference(product.tax_code)!=='txcd_10103001') return null;
  return price;
}

export async function openManagedSubscriptionCheckout(stripe,db,accountId,interval,config,now) {
  const price=await verifiedPrice(stripe,config,interval);
  if (!price) return {status:503};
  config={...config,priceObjects:{[interval]:price}};
  let reservation=await reserveSubscription(db,accountId,interval,price.id,now);
  if (!reservation || reservation.provider_subscription_id) return {status:409};

  // Replace only a Checkout Stripe has confirmed expired. Ambiguous requests
  // keep their reservation and Stripe idempotency key rather than create a second bill.
  let checkout=reservation.checkout_id?await stripe.checkout.sessions.retrieve(reservation.checkout_id):null;
  if (checkout?.status==='expired' && checkout.payment_status==='unpaid' && !checkout.subscription &&
      checkout.livemode===true && checkout.client_reference_id===accountId &&
      checkout.metadata?.attempt_id===reservation.attempt_id && checkout.id===reservation.checkout_id) {
    await clearExpiredCheckout(db,reservation);
    reservation=await reserveSubscription(db,accountId,interval,price.id,now);
    if(!reservation||reservation.provider_subscription_id)return {status:409};
    checkout=reservation.checkout_id?await stripe.checkout.sessions.retrieve(reservation.checkout_id):null;
  }
  if (reservation.interval!==interval || reservation.price_id!==price.id ||
      reservation.expires_at<=Math.floor(now/1000)) return {status:409};

  if (!checkout) {
    const metadata={flow:FLOW,attempt_id:reservation.attempt_id,price_id:price.id};
    checkout=await stripe.checkout.sessions.create({
      mode:'subscription',line_items:[{price:price.id,quantity:1}],managed_payments:{enabled:true},
      expires_at:reservation.expires_at,client_reference_id:accountId,metadata,
      subscription_data:{metadata:{...metadata,account_id:accountId}},
      success_url:ACCOUNT_ORIGIN+'/conta/?checkout=received',
      cancel_url:ACCOUNT_ORIGIN+'/conta/?checkout=cancelled'
    },{idempotencyKey:'b6l-subscription-'+reservation.attempt_id});
  }
  if (!sessionMatchesReservation(checkout,reservation,config)||checkout.status!=='open'||checkout.payment_status!=='unpaid') return {status:409};
  let url;
  try {url=new URL(checkout.url);}catch{return {status:503};}
  if (url.origin!=='https://checkout.stripe.com'||url.username||url.password||
      !/^\/(?:c|g)\/pay\/cs_live_[A-Za-z0-9_]+$/.test(url.pathname)||
      !url.pathname.endsWith('/'+checkout.id)) return {status:503};
  if (!await bindSubscriptionCheckout(db,reservation,checkout.id,null)) return {status:409};
  return {status:200,checkoutUrl:url.href};
}
