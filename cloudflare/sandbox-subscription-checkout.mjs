import {authorize} from './authorization-policy.mjs';
import {verifiedRecurringPrice} from './recurring-price-policy.mjs';

export const SUBSCRIPTION_SANDBOX_ORIGIN='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
export function sandboxSubscriptionPlan(env) {
 const plan=env.SUBSCRIPTION_SANDBOX_PLAN || 'PRO_BUSINESS';
 return ['PRO_BUSINESS','MASTER_PRO'].includes(plan)?plan:null;
}
export function sandboxSubscriptionFixture(env,interval) {
 const plan=sandboxSubscriptionPlan(env);
 const month=env.SUBSCRIPTION_SANDBOX_ACCOUNT_ID;
 const year=env.SUBSCRIPTION_SANDBOX_YEAR_ACCOUNT_ID;
 if(plan!=='MASTER_PRO')return month;
 if(!/^b6l-intermedio-fixture-m\d\d$/.test(month||'')||!/^b6l-intermedio-fixture-y\d\d$/.test(year||''))return null;
 return interval==='year'?year:month;
}
const unavailable=()=>response(503,{error:'Checkout de teste indisponível.'});

async function admittedTestAccount(db,accountId){
 const row=await db.prepare(`SELECT 1 AS admitted FROM accounts a
  JOIN account_onboarding o ON o.account_id=a.id
  JOIN payhip_admission_payments p ON p.account_id=a.id
  WHERE a.id=? AND a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL
   AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL LIMIT 1`).bind(accountId).first();
 return row?.admitted===1;
}

async function makeStripe(key){
 const {default:Stripe}=await import('stripe');
 return new Stripe(key,{apiVersion:'2026-11-18.endive',maxNetworkRetries:2,timeout:10000});
}

// Some HTTP gateways deliver a zero-byte POST as an already-closed stream.
async function hasEmptyPostBody(request) {
 const length=request.headers.get('Content-Length');
 if(length!==null&&length!=='0')return false;
 if(request.body===null)return true;
 const reader=request.body.getReader();
 let timer;
 try{
  return await Promise.race([
   reader.read().then((chunk)=>chunk.done===true),
   new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1000);})
  ]);
 }catch{return false;}
 finally{
  clearTimeout(timer);
  reader.cancel().catch(()=>{});
 }
}

export async function sandboxSubscriptionCheckout(request,env,deps){
 const url=new URL(request.url);
 // Production host must not exercise this route, even with sandbox variables present.
 if(url.origin!==SUBSCRIPTION_SANDBOX_ORIGIN)return response(404,{error:'Not found'});
 if(env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true'||env.SUBSCRIPTION_SANDBOX_ENABLED!=='true'
    ||env.SUBSCRIPTION_SANDBOX_DB_VERIFIED!=='true'||!env.DB
    ||!/^rk_test_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_KEY||'')
    ||!/^[A-Za-z0-9_-]{16,80}$/.test(env.SUBSCRIPTION_SANDBOX_ACCOUNT_ID||''))return unavailable();
 if(request.method!=='POST')return response(405,{error:'Method not allowed'});
 if(request.headers.get('Origin')!==SUBSCRIPTION_SANDBOX_ORIGIN)return response(403,{error:'Forbidden'});
 if(url.search)return response(400,{error:'Pedido inválido.'});
 const interval=url.pathname==='/api/billing/stripe/sandbox-checkout/month'?'month':
  url.pathname==='/api/billing/stripe/sandbox-checkout/year'?'year':null;
 if(!interval)return response(404,{error:'Not found'});
 const plan=sandboxSubscriptionPlan(env), account=sandboxSubscriptionFixture(env,interval);
 if(!plan||!account)return unavailable();
 const priceId=interval==='month'?env.SUBSCRIPTION_SANDBOX_MONTH_PRICE:env.SUBSCRIPTION_SANDBOX_YEAR_PRICE;
 if(!/^price_[A-Za-z0-9]+$/.test(priceId||'')||!/^prod_[A-Za-z0-9]+$|^b6l_[a-z0-9_]+$/.test(env.SUBSCRIPTION_SANDBOX_PRODUCT||''))return unavailable();
 let stage='identity';
 try{
  const limited=await deps.checkAuthRate(request,env);
  if(limited)return response(limited,{error:'Checkout de teste indisponível.'});
  if(!await hasEmptyPostBody(request))return response(400,{error:'Pedido inválido.'});
  const session=await deps.resolveSession(request,env);
  if(!authorize(session,'profile:edit')||session.userId!==account||
     !await admittedTestAccount(env.DB,session.userId))return response(403,{error:'Acesso de teste não autorizado.'});
  stage='test-price';
  const stripe=await (deps.makeStripe||makeStripe)(env.SUBSCRIPTION_SANDBOX_KEY);
  const price=await stripe.prices.retrieve(priceId,plan==='MASTER_PRO'?{expand:['product']}:undefined);
  const expected=verifiedRecurringPrice(price,{[priceId]:{plan,interval}});
  const productId=typeof price.product==='string'?price.product:price.product?.id;
  if(!expected||price.livemode!==false||price.billing_scheme!=='per_unit'||price.transform_quantity
    ||productId!==env.SUBSCRIPTION_SANDBOX_PRODUCT)
   return response(503,{error:'Checkout de teste indisponível.',stage:'price-verification'});
  stage='test-product';
  const managed=env.SUBSCRIPTION_SANDBOX_MANAGED_PAYMENTS_REQUIRED==='true';
  const product=plan==='MASTER_PRO'&&price.product?.id===productId?price.product:await stripe.products.retrieve(productId);
  if(product?.id!==productId||product?.active!==true||product.livemode!==false||
     (managed&&(product.tax_code!=='txcd_10103001'||price.tax_behavior!=='inclusive')))
   return response(503,{error:'Checkout de teste indisponível.',stage:'product-verification'});
  const window=String(Math.floor(Date.now()/3600000));
  stage='stripe-checkout';
  const created=await stripe.checkout.sessions.create({
   mode:'subscription',line_items:[{price:priceId,quantity:1}],
   ...(managed?{managed_payments:{enabled:true}}:{automatic_tax:{enabled:true}}),
   client_reference_id:session.userId,
   integration_identifier:'b6l_subscriptions_sandbox_nyfjrsvk',
   metadata:{flow:'b6l-subscription-sandbox'},
   subscription_data:{metadata:{flow:'b6l-subscription-sandbox',account_id:session.userId}},
   success_url:SUBSCRIPTION_SANDBOX_ORIGIN+'/conta/',
   cancel_url:SUBSCRIPTION_SANDBOX_ORIGIN+'/conta/'
  },{idempotencyKey:'b6l-sandbox-'+session.userId+'-'+priceId+'-'+interval+'-'+(managed?'managed-':'')+window});
  // A checkout link is not proof of payment. Never write an entitlement here.
  stage='checkout-verification';
  const link=new URL(created.url);
  if((managed&&created.managed_payments?.enabled!==true)||created.livemode!==false||created.mode!=='subscription'||created.status!=='open'||created.payment_status!=='unpaid'
    ||created.currency!=='eur'||created.amount_subtotal!==expected.amount||link.origin!=='https://checkout.stripe.com'
    ||link.username||link.password||!/^\/(?:c|g)\/pay\/cs_test_[A-Za-z0-9_]+$/.test(link.pathname)||link.search!=='')return response(503,{error:'Checkout de teste indisponível.',stage:'checkout-verification'});
  return response(200,{test:true,checkoutUrl:link.href,interval,subtotalCents:expected.amount});
 }catch(error){
  if(stage==='identity')return unavailable();
  const type=['StripeAuthenticationError','StripePermissionError','StripeInvalidRequestError','StripeRateLimitError','StripeIdempotencyError'].includes(error?.type)?error.type:'other';
  const parameter=['automatic_tax','integration_identifier','line_items','success_url','cancel_url'].find(value=>error?.param===value||error?.param?.startsWith(value+'['));
  return response(503,{error:'Checkout de teste indisponível.',stage,category:type,...(parameter?{parameter}:{})});
 }
}
