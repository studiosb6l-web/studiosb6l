import app from './artists-api-entry.mjs';
import mediaPilot from './private-media-pilot/worker.mjs';
import {sandboxCheckoutReturn,sandboxSubscriptionAccount,SANDBOX_BILLING_PAGE} from './sandbox-subscription-account.mjs';

const sandboxHost = 'studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const routes = new Set([
  '/api/billing/stripe/sandbox-checkout/month',
  '/api/billing/stripe/sandbox-checkout/year',
  '/api/billing/stripe/sandbox-checkout/webhook'
]);
// Only open the isolated test surface for a scheduled, short operator window.
const WINDOW_LIMIT_MS = 30 * 60 * 1000;
export function isCheckoutTestWindowOpen(env, now = Date.now()) {
  if (env?.STOP_SERVICE !== 'false' || env?.SUBSCRIPTION_SANDBOX_ENABLED !== 'true' ||
      env?.SUBSCRIPTION_SANDBOX_DB_VERIFIED !== 'true' || env?.SUBSCRIPTION_SANDBOX_WEBHOOK_ENABLED !== 'true' ||
      !env.DB || !env.SUBSCRIPTION_SANDBOX_DB || !/^rk_test_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_KEY || '') ||
      !/^rk_test_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_WEBHOOK_KEY || '') ||
      !/^whsec_[A-Za-z0-9]+$/.test(env.SUBSCRIPTION_SANDBOX_WEBHOOK_SECRET || '')) return false;
  return isSandboxWindowOpen(env,now);
}
function isSandboxWindowOpen(env,now = Date.now()) {
  const start = env.SUBSCRIPTION_SANDBOX_WINDOW_START_MS || '';
  const end = env.SUBSCRIPTION_SANDBOX_WINDOW_END_MS || '';
  if (!/^\d{13}$/.test(start) || !/^\d{13}$/.test(end)) return false;
  const startTime = Number(start);
  const endTime = Number(end);
  return Number.isSafeInteger(now) && endTime > startTime && endTime - startTime <= WINDOW_LIMIT_MS &&
    now >= startTime && now < endTime;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const headers = { 'Cache-Control': 'no-store' };
    if (url.origin !== 'https://'+sandboxHost) return new Response(null, {status:404,headers});
    if (url.pathname.startsWith('/ensaio/') && env.PRIVATE_MEDIA_PILOT_ENABLED === 'true') {
      return mediaPilot.fetch(request, {
        ...env,
        DB: env.SUBSCRIPTION_SANDBOX_DB,
        STOP_SERVICE: 'false',
        LABEL_RECORDING_GATE_ENABLED: 'true',
        LABEL_RECORDING_STAGING_ONLY: 'true',
        RX_PRIVATE_PILOT_ONLY: 'true',
        PAID_SUBSCRIPTIONS_VERIFIED: 'true',
        AMBASSADOR_ENABLED: 'true',
      });
    }
    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({service:'studiosb6l-artists-api-sandbox',mode:'sandbox',checkoutEnabled:isCheckoutTestWindowOpen(env)&&env.SUBSCRIPTION_SANDBOX_WEBHOOK_ONLY!=='true',databaseBindings:!!env.DB&&!!env.SUBSCRIPTION_SANDBOX_DB},{headers});
    }
    if (request.method === 'GET' && url.pathname === '/conta/') return sandboxCheckoutReturn();
    if (request.method === 'GET' && url.pathname === SANDBOX_BILLING_PAGE &&
        isSandboxWindowOpen(env) && env.SUBSCRIPTION_SANDBOX_ACCOUNT_PAGE_ENABLED === 'true') {
      return sandboxSubscriptionAccount(request,env);
    }
    if (!isCheckoutTestWindowOpen(env) || request.method !== 'POST' || !routes.has(url.pathname)) {
      return new Response(null,{status:404,headers});
    }
    if (env.SUBSCRIPTION_SANDBOX_WEBHOOK_ONLY === 'true' && url.pathname !== '/api/billing/stripe/sandbox-checkout/webhook') {
      return new Response(null,{status:404,headers});
    }
    return app.fetch(request,env,ctx);
  }
};
