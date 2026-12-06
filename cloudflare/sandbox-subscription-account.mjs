import {sandboxSubscriptionFixture,sandboxSubscriptionPlan} from './sandbox-subscription-checkout.mjs';
import {checkAuthRate} from './auth-readiness.mjs';
import {authorize} from './authorization-policy.mjs';
import {loadPaidMembership} from './paid-subscription-store.mjs';
import {resolveSession} from './session-guard.mjs';

export const SANDBOX_BILLING_PAGE = '/conta/faturacao/';
const fixtures = new Set(['b6l-sandbox-fixture-01', 'b6l-sandbox-fixture-02', 'b6l-sandbox-fixture-03']);
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[character]);

function page(status, title, content) {
  return new Response(`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} | STUDIOSB6L</title><style>body{background:#101827;color:#f5f2ed;font:17px/1.6 system-ui;margin:0}main{max-width:38rem;margin:10vh auto;padding:1.75rem}a,a:visited{color:#f6cb83}dt{font-weight:700}dd{margin:0 0 .65rem}</style><main><p>STUDIOSB6L · Ambiente de teste</p><h1>${title}</h1>${content}</main></html>`, {
    status,
    headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'private, no-store',
      'Referrer-Policy':'no-referrer',
      'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    }
  });
}

export function sandboxCheckoutReturn() {
  // A cross-site Stripe return may omit the SameSite=Strict login cookie.
  // The account link makes a same-site navigation that can carry the cookie.
  return page(200, 'A tua conta de teste', `<p>Consulta o estado da subscrição e a fatura na tua área de faturação.</p><p><a href="${SANDBOX_BILLING_PAGE}">Ver plano e fatura</a></p>`);
}

async function makeStripe(key) {
  const {default:Stripe} = await import('stripe');
  return new Stripe(key, {apiVersion:'2026-11-18.endive',maxNetworkRetries:0,timeout:3000});
}

function stripeInvoiceLink(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://invoice.stripe.com' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export async function sandboxSubscriptionAccount(request, env, deps = {}) {
  const unavailable = () => page(503, 'Faturação indisponível', '<p>Tenta novamente na área de teste.</p>');
  const isolated = env.SUBSCRIPTION_SANDBOX_DB;
  const key = env.SUBSCRIPTION_SANDBOX_WEBHOOK_KEY || '';
  if (!isolated || env.STOP_SERVICE !== 'false' || env.PREVIEW_ISOLATED === 'true' ||
      env.SUBSCRIPTION_SANDBOX_DB_VERIFIED !== 'true' || env.SUBSCRIPTION_SANDBOX_ACCOUNT_PAGE_ENABLED !== 'true' ||
      !/^rk_test_[A-Za-z0-9]+$/.test(key)) return unavailable();
  const accountEnv = {...env,DB:isolated,PAID_SUBSCRIPTIONS_VERIFIED:'true'};
  try {
    const limited = await (deps.checkAuthRate || checkAuthRate)(request, accountEnv);
    if (limited) return limited === 429 ? page(429, 'Demasiados pedidos', '<p>Tenta novamente mais tarde.</p>') : unavailable();
    const session = await (deps.resolveSession || resolveSession)(request, accountEnv);
    const expected=sandboxSubscriptionPlan(env);
    const allowed=expected==='MASTER_PRO'?new Set([sandboxSubscriptionFixture(env,'month'),sandboxSubscriptionFixture(env,'year')].filter(Boolean)):fixtures;
    if (!authorize(session,'profile:read') || !allowed.has(session.userId)) {
      return page(401, 'Sessão de teste necessária', '<p>Abre a área de faturação com uma sessão de teste válida.</p>');
    }
    const now = Date.now();
    const membership = await loadPaidMembership(session.userId, accountEnv, now);
    const planLabel=expected==='MASTER_PRO'?'Intermédio':'PRO Business';
    if (!expected || membership?.plan !== expected) {
      return page(200, 'Faturação de teste', `<p>A conta ainda não tem um plano ${planLabel} ativo.</p>`);
    }
    const row = await isolated.prepare('SELECT provider_subscription_id FROM paid_subscription_entitlements WHERE account_id=? AND plan=? AND paid_until=? AND revoked_at IS NULL LIMIT 1')
      .bind(session.userId,membership.plan,membership.paidUntil).first();
    const subscriptionId = row?.provider_subscription_id;
    if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId || '')) return unavailable();
    const stripe = await (deps.makeStripe || makeStripe)(key);
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    if (subscription.id !== subscriptionId || subscription.livemode !== false ||
        subscription.metadata?.flow !== 'b6l-subscription-sandbox' ||
        subscription.metadata.account_id !== session.userId || subscription.status !== 'active') return unavailable();
    if (!/^in_[A-Za-z0-9]+$/.test(subscription.latest_invoice || '')) return unavailable();
    const invoice = await stripe.invoices.retrieve(subscription.latest_invoice);
    const interval = subscription.items?.data?.[0]?.price?.recurring?.interval;
    const label = {month:'mensal',year:'anual'}[interval];
    const invoiceUrl = stripeInvoiceLink(invoice.hosted_invoice_url);
    if (!label || invoice.id !== subscription.latest_invoice || invoice.livemode !== false ||
        invoice.parent?.subscription_details?.subscription !== subscriptionId || invoice.customer !== subscription.customer ||
        invoice.status !== 'paid' || invoice.currency !== 'eur' || !invoice.number || !invoiceUrl ||
        !Number.isSafeInteger(invoice.amount_paid) || invoice.amount_paid <= 0) return unavailable();

    const formatter = new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
    const until = new Intl.DateTimeFormat('pt-PT',{dateStyle:'long',timeZone:'Europe/Madrid'}).format(membership.paidUntil);
    return page(200, 'Faturação de teste', `<dl><dt>Plano</dt><dd>${planLabel} ${label}</dd><dt>Acesso ativo até</dt><dd>${until}</dd><dt>Valor pago</dt><dd>${formatter.format(invoice.amount_paid/100)}</dd><dt>Fatura paga</dt><dd>${escapeHtml(invoice.number)}</dd></dl><p><a href="${escapeHtml(invoiceUrl)}" rel="noreferrer">Abrir fatura no Stripe</a></p>`);
  } catch {
    return unavailable();
  }
}
