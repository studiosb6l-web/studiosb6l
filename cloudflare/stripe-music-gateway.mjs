import Stripe from 'stripe';
import {quoteMusicCart} from './music-store-quote.mjs';
const validPrice=(p,expected,livemode)=>p?.object==='price'&&p.active===true&&p.livemode===livemode&&p.currency==='eur'&&p.unit_amount===expected.amount&&p.tax_behavior==='inclusive'&&p.type==='one_time'&&!p.recurring&&!p.transform_quantity&&p.billing_scheme==='per_unit'&&p.product?.active===true&&p.product.id===expected.product&&/^txcd_\d{8}$/.test(expected.taxCode||'')&&(typeof p.product.tax_code==='string'?p.product.tax_code:p.product.tax_code?.id)===expected.taxCode;
export function musicStripeGateway(env,client){
 // Deliberately test-only until fiscal, storage and full acceptance are verified.
 // Production keys cannot enable this rollout, even if a flag is set by mistake.
 if(env?.STRIPE_MUSIC_TEST_ENABLED!=='true'||env.STRIPE_MUSIC_TEST_DB_VERIFIED!=='true'||env.STRIPE_MANAGED_PAYMENTS_VERIFIED!=='true'||env.STOP_SERVICE==='true'||env.PREVIEW_ISOLATED==='true'||!/^rk_test_/.test(env.STRIPE_MUSIC_TEST_KEY||''))throw Error('Test payment integration unavailable');
 const stripe=client||new Stripe(env.STRIPE_MUSIC_TEST_KEY,{apiVersion:'2026-11-18.endive',maxNetworkRetries:2,timeout:15000});
 let catalog;
 try{catalog=JSON.parse(env.STRIPE_MUSIC_TEST_CATALOG);}catch{throw Error('Test catalog unavailable');}
 return {
  async checkout(order){
   const cart=JSON.parse(order.cart_json),q=quoteMusicCart(cart),item=catalog[q.offer==='six'?'six':'track'];
   if(order.livemode!==0||!item||typeof item.price!=='string'||!/^price_/.test(item.price)||typeof item.product!=='string')throw Error('Test catalog unavailable');
   const expected={...item,amount:q.offer==='six'?1499:299};
   const price=await stripe.prices.retrieve(item.price,{expand:['product']});
   if(!validPrice(price,expected,false))throw Error('Stripe price drift');
   const discounts=[];
   if(q.coupon){
    const coupon=await stripe.coupons.retrieve(catalog.coupon);
    if(coupon.id!==catalog.coupon||coupon.livemode!==false||coupon.valid!==true||coupon.percent_off!==10||coupon.amount_off!==null||coupon.duration!=='once'||coupon.applies_to?.products&&!coupon.applies_to.products.includes(item.product))throw Error('Stripe coupon drift');
    discounts.push({coupon:coupon.id});
   }
   const existing=order.session_id?await stripe.checkout.sessions.retrieve(order.session_id):null;
   if(existing){if(existing.managed_payments?.enabled!==true)throw Error('Managed Payments not confirmed');return existing;}
   const checkout=await stripe.checkout.sessions.create({
    managed_payments:{enabled:true},
    mode:'payment',line_items:[{price:item.price,quantity:q.stripeQuantity}],...(discounts.length?{discounts}:{}),
    client_reference_id:order.id,metadata:{b6l_order:order.id,b6l_cart:order.fingerprint},
    integration_identifier:'b6l_music_test_abcdefgh',
    success_url:'https://www.studiosb6l.com/conta/?checkout=received',cancel_url:'https://www.studiosb6l.com/music-store.html'
   },{idempotencyKey:'b6l-music-test-'+order.id});
   if(checkout.managed_payments?.enabled!==true)throw Error('Managed Payments not confirmed');
   return checkout;
  },
  verify(body,signature){
   if(!/^whsec_/.test(env.STRIPE_MUSIC_TEST_WEBHOOK_SECRET||''))throw Error('Webhook unavailable');
   return stripe.webhooks.constructEventAsync(body,signature,env.STRIPE_MUSIC_TEST_WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider());
  }
 };
}
