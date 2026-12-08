import app from './artists-api-entry.mjs';

const sandboxHost = 'studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const routes = new Set([
  '/api/billing/stripe/sandbox-checkout/month',
  '/api/billing/stripe/sandbox-checkout/year',
  '/api/billing/stripe/sandbox-checkout/webhook'
]);
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const headers = { 'Cache-Control': 'no-store' };
    const cutoff = env.SUBSCRIPTION_SANDBOX_WINDOW_UNTIL === undefined ? null : Number(env.SUBSCRIPTION_SANDBOX_WINDOW_UNTIL);
    const beforeCutoff = cutoff === null || (Number.isSafeInteger(cutoff) && Date.now() < cutoff);
    if (url.hostname !== sandboxHost) return new Response(null, {status:404,headers});
    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({service:'studiosb6l-artists-api-sandbox',mode:'sandbox',checkoutEnabled:beforeCutoff&&env.SUBSCRIPTION_SANDBOX_ENABLED==='true'&&env.STOP_SERVICE==='false',databaseBindings:!!env.DB&&!!env.SUBSCRIPTION_SANDBOX_DB},{headers});
    }
    if (!beforeCutoff || env.STOP_SERVICE !== 'false' || request.method !== 'POST' || !routes.has(url.pathname)) {
      return new Response(null,{status:404,headers});
    }
    return app.fetch(request,env,ctx);
  }
};
