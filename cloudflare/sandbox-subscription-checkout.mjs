import {authorize} from './authorization-policy.mjs';
import {verifiedRecurringPrice} from './recurring-price-policy.mjs';

export const SUBSCRIPTION_SANDBOX_ORIGIN='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
export function sandboxSubscriptionPlan(env) {
 const plan=env.SUBSCRIPTION_SANDBOX_PLAN || 'PRO_BUSINESS';
 return ['PRO','PRO_BUSINESS','MASTER_PRO'].includes(plan)?plan:null;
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
 if(request.body){
  const reader=request.body.getReader();
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(value.byteLength){await reader.cancel();return response(400,{error:'Pedido inválido.'});}
   }
  }catch{return response(400,{error:'Pedido inválido.'});}
  finally{reader.releaseLock();}
 }
 const interval=url.pathname==='/api/billing/stripe/sandbox-checkout/month'?'month':
  url.pathname==='/api/billing/stripe/sandbox-checkout/year'?'year':null;
 if(!interval)return response(404,{error:'Not found'});
 const plan=sandboxSubscriptionPlan(env);
 if(!plan)return unavailable();
 const priceId=interval==='month'?env.SUBSCRIPTION_SANDBOX_MONTH_PRICE:env.SUBSCRIPTION_SANDBOX_YEAR_PRICE;
 if(!/^price_[A-Za-z0-9]+$/.test(priceId||'')||!/^prod_[A-Za-z0-9]+$|^b6l_[a-z0-9_]+$/.test(env.SUBSCRIPTION_SANDBOX_PRODUCT||''))return unavailable();
 try{
  const limited=await deps.checkAuthRate(request,env);
  if(limited)return response(limited,{error:'Checkout de teste indisponível.'});
  const session=await deps.resolveSession(request,env);
  if(!authorize(session,'profile:edit')||session.userId!==env.SUBSCRIPTION_SANDBOX_ACCOUNT_ID||
     !await admittedTestAccount(env.DB,session.userId))return response(403,{error:'Acesso de teste não autorizado.'});
  const stripe=await (deps.makeStripe||makeStripe)(env.SUBSCRIPTION_SANDBOX_KEY);
  const price=await stripe.prices.retrieve(priceId,{expand:['product']});
  const expected=verifiedRecurringPrice(price,{[priceId]:{plan,interval}});
  if(!expected||price.livemode!==false||price.billing_scheme!=='per_unit'||price.transform_quantity
    ||price.product?.id!==env.SUBSCRIPTION_SANDBOX_PRODUCT||price.product?.active!==true||price.product?.livemode!==false)return unavailable();
  const window=String(Math.floor(Date.now()/3600000));
  const created=await stripe.checkout.sessions.create({
   mode:'subscription',line_items:[{price:priceId,quantity:1}],automatic_tax:{enabled:true},
   client_reference_id:session.userId,
   integration_identifier:'b6l_subscriptions_sandbox_nyfjrsvk',
   metadata:{flow:'b6l-subscription-sandbox'},
   subscription_data:{metadata:{flow:'b6l-subscription-sandbox',account_id:session.userId}},
   success_url:SUBSCRIPTION_SANDBOX_ORIGIN+'/conta/',
   cancel_url:SUBSCRIPTION_SANDBOX_ORIGIN+'/conta/'
  },{idempotencyKey:'b6l-sandbox-'+session.userId+'-'+priceId+'-'+window});
  // A checkout link is not proof of payment. Never write an entitlement here.
  const link=new URL(created.url);
  if(created.livemode!==false||created.mode!=='subscription'||created.status!=='open'||created.payment_status!=='unpaid'
    ||created.currency!=='eur'||created.amount_subtotal!==expected.amount||link.origin!=='https://checkout.stripe.com'
    ||link.username||link.password||!/^\/(?:c|g)\/pay\/cs_test_[A-Za-z0-9_]+$/.test(link.pathname)||link.search!=='')return unavailable();
  return response(200,{test:true,checkoutUrl:link.href,interval,subtotalCents:expected.amount});
 }catch{return unavailable();}
}
