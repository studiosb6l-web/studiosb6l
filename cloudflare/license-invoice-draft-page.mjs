import {ACCOUNT_ORIGIN} from './auth-origins.mjs';
import {draftMarkup,draftCss,draftScript} from './license-invoice-draft-form.mjs';
import {authorize} from './authorization-policy.mjs';

export const LICENSE_INVOICE_DRAFT_PATH = '/administracao/fatura-licenca/';
const headers = {
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'no-referrer'
};
export async function ownerLicenseInvoiceDraftRoute(request, env, resolveSession) {
  const url = new URL(request.url);
  if (env.PREVIEW_ISOLATED === 'true' || env.STOP_SERVICE === 'true' || env.OWNER_ADMIN_ENABLED !== 'true')
    return new Response('Indisponível', {status:503,headers});
  if (request.method !== 'GET')
    return new Response('Método não permitido', {status:405,headers:{...headers,Allow:'GET'}});
  const origin = request.headers.get('Origin');
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (url.origin !== ACCOUNT_ORIGIN || (origin && origin !== ACCOUNT_ORIGIN) ||
      (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none'))
    return new Response('Acesso recusado', {status:403,headers});
  const session = await resolveSession(request,env);
  if (!authorize(session,'admin:read'))
    return new Response(null,{status:303,headers:{...headers,Location:'/administracao/'}});
  return licenseInvoiceDraftPage();
}

// Only hard-coded module strings may enter this template. Never pass request,
// session, customer data, or HTML from bindings into the markup/style/script.
export function licenseInvoiceDraftPage() {
  const nonce = crypto.randomUUID();
  return new Response(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Emitir fatura e licença | STUDIOSB6L</title><style nonce="${nonce}">*{box-sizing:border-box}body{margin:0;background:#101827;color:#f5f0e5;font:16px/1.5 system-ui,sans-serif}main{max-width:1000px;margin:auto;padding:20px}a,h1{color:#e1bf78}.draft-status{display:inline-block;background:#352a18;color:#f5d490;border:1px solid #92733b;padding:5px 10px;border-radius:7px}.draft-shell{background:#172338;border:1px solid #52647a;padding:clamp(16px,4vw,36px);border-radius:14px}${draftCss}</style></head><body><main><nav aria-label="Administração"><a href="/administracao/">Voltar à administração</a></nav><h1>Emitir fatura e licença</h1><p class="draft-status">Rascunho local · emissão desativada</p><div class="draft-shell">${draftMarkup}</div></main>${draftScript ? `<script nonce="${nonce}">${draftScript}</script>` : ''}</body></html>`, {headers:{
    ...headers,'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data: blob:; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`
  }});
}
