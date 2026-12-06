import Stripe from 'stripe';
import {ACCOUNT_ORIGIN, trustedAuthOrigin} from './auth-origins.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {APPROVED_PLANS} from './approved-plan-catalog.mjs';
import {institutionalLedgerReady,intermediateLedgerReady,isInstitutionalAccount,subscriptionOffers} from './managed-subscription-api.mjs';
import {canStartSubscription} from './managed-subscription-records.mjs';
import {resolveSession} from './session-guard.mjs';

export const SUBSCRIPTION_ACCOUNT_PATH = '/api/billing/stripe/subscription/account';
const providerId = (id,prefix) => typeof id === 'string' && id.startsWith(prefix) && /^[a-zA-Z0-9_]+$/.test(id);
const reference = value => typeof value === 'string' ? value : value?.id;
const reply = (status, data) => Response.json(data,{
  status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
});

function createStripe(key) {
  return new Stripe(key,{apiVersion:'2026-11-18.endive',maxNetworkRetries:0,timeout:3000});
}

function verifiedInvoiceUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://invoice.stripe.com' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function latestPaidInvoice(stripe, subscriptionId, accountId) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const customer = reference(sub?.customer);
  if (sub?.object !== 'subscription' || sub.id !== subscriptionId || sub.livemode !== true ||
      sub.metadata?.flow !== 'b6l-subscription' || sub.metadata?.account_id !== accountId ||
      !providerId(customer,'cus_')) return null;
  const invoices = await stripe.invoices.list({subscription:subscriptionId,status:'paid',limit:1});
  const invoice = invoices?.data?.[0];
  const url = verifiedInvoiceUrl(invoice?.hosted_invoice_url);
  if (!invoice || invoice.object !== 'invoice' || invoice.livemode !== true || invoice.issuer?.type !== 'stripe' ||
      invoice.status !== 'paid' || invoice.currency !== 'eur' || reference(invoice.customer) !== customer ||
      invoice.parent?.type !== 'subscription_details' || reference(invoice.parent.subscription_details?.subscription) !== subscriptionId ||
      !Number.isSafeInteger(invoice.amount_paid) || invoice.amount_paid <= 0 ||
      typeof invoice.number !== 'string' || !invoice.number || !url) return null;
  return {number:invoice.number,amountCents:invoice.amount_paid,currency:'EUR',url};
}

export async function subscriptionAccountApi(request, env={}, deps={}) {
  const url = new URL(request.url);
  if (url.origin !== ACCOUNT_ORIGIN || url.pathname !== SUBSCRIPTION_ACCOUNT_PATH) return reply(404,{success:false});
  if (request.method !== 'GET') return reply(405,{success:false});
  if (url.search) return reply(400,{success:false});
  const origin = request.headers.get('Origin');
  if (origin && !trustedAuthOrigin(origin)) return reply(403,{success:false});
  const key = env.STRIPE_SUBSCRIPTIONS_LIVE_KEY;
  if (!env.DB || env.PAID_SUBSCRIPTIONS_VERIFIED !== 'true' || env.STOP_SERVICE === 'true' ||
      env.PREVIEW_ISOLATED === 'true' || !/^rk_live_[A-Za-z0-9]+$/.test(key||'')) return reply(503,{success:false});

  try {
    const limited = await (deps.checkAuthRate || checkAuthRate)(request,env);
    if (limited) return reply(limited,{success:false});
    const session = await (deps.resolveSession || resolveSession)(request,env);
    if (!authorize(session,'profile:read') || session.role === 'owner') return reply(401,{success:false});
    const membership = await loadPaidMembership(session.userId,env);
    // Keep an owned invoice accessible even when billing access has ended.
    const record = await env.DB.prepare(`SELECT e.provider_subscription_id FROM paid_subscription_entitlements e
      JOIN accounts a ON a.id=e.account_id WHERE e.account_id=? AND a.verified=1 AND a.disabled=0 LIMIT 1`).bind(session.userId).first();
    const id = record?.provider_subscription_id;
    if (!providerId(id,'sub_')) {
      const available=Object.keys(subscriptionOffers(env));
      if (available.includes('MASTER_PRO')&&!await intermediateLedgerReady(env.DB)) available.splice(available.indexOf('MASTER_PRO'),1);
      if (available.includes('INSTITUTIONAL_PREMIUM')&&(!isInstitutionalAccount(session)||!await institutionalLedgerReady(env.DB)))
        available.splice(available.indexOf('INSTITUTIONAL_PREMIUM'),1);
      const offers=available.length&&await canStartSubscription(env,session.userId)
        ? Object.fromEntries(available.map(plan=>[plan,{month:APPROVED_PLANS[plan].monthly,year:APPROVED_PLANS[plan].annual}]))
        : null;
      return reply(200,{success:true,membership,invoice:null,...(offers?{offers,offer:offers.PRO_BUSINESS}:{})});
    }
    let invoice;
    try {
      invoice = await latestPaidInvoice((deps.createStripe || createStripe)(key),id,session.userId);
    } catch {
      return reply(200,{success:true,membership,invoice:null,invoiceUnavailable:true});
    }
    return reply(200,{success:true,membership,invoice,invoiceUnavailable:!invoice});
  } catch {
    return reply(503,{success:false});
  }
}
