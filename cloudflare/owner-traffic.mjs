import {ownerActionSummary,readOwnerActionCounts} from './owner-action-counts.mjs';
const property = '564438158';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const reportUrl = 'https://analyticsdata.googleapis.com/v1beta/properties/' + property + ':runReport';
const readScope = 'https://www.googleapis.com/auth/analytics.readonly';
const metrics = ['sessions', 'activeUsers', 'screenPageViews'];
const periods = [{startDate:'7daysAgo',endDate:'yesterday'},{startDate:'14daysAgo',endDate:'8daysAgo'}];
const labels = ['Visitas (sessões)', 'Utilizadores ativos', 'Visualizações de páginas'];
const encoder = new TextEncoder();
const base64url = value => btoa(Array.from(value, byte => String.fromCharCode(byte)).join('')).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');

async function tokenFor(raw, network) {
  const {client_email, private_key} = JSON.parse(raw);
  if (typeof client_email !== 'string' || typeof private_key !== 'string' || !/^-----BEGIN PRIVATE KEY-----\s/.test(private_key)) throw Error('Invalid credentials');
  const der = Uint8Array.from(atob(private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'')), c=>c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const iat = Math.floor(Date.now()/1000);
  const claims = {iss:client_email,scope:readScope,aud:tokenUrl,iat,exp:iat+300};
  const payload = [JSON.stringify({alg:'RS256',typ:'JWT'}),JSON.stringify(claims)].map(x=>base64url(encoder.encode(x))).join('.');
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(payload)));
  const response = await network(tokenUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:payload+'.'+base64url(sig)})});
  if (!response.ok) throw Error('Token unavailable');
  const data = await response.json();
  if (typeof data?.access_token !== 'string' || !data.access_token) throw Error('Token missing');
  return data.access_token;
}

export function parseOwnerTraffic(report) {
  if (report?.metadata?.subjectToThresholding || report?.metadata?.samplingMetadatas?.length) return [null,null];
  if (report?.metricHeaders?.map(h=>h.name).join(',') !== metrics.join(',')) return [null,null];
  return ['date_range_0','date_range_1'].map(id=>{
    const candidates = (report.rows || []).filter(r=>r.dimensionValues?.[0]?.value===id);
    if (candidates.length!==1) return null;
    const raw = candidates[0].metricValues;
    if (raw?.length!==3 || !raw.every(v=>typeof v.value==='string' && /^\d+$/.test(v.value) && Number.isSafeInteger(Number(v.value)))) return null;
    return raw.map(v=>Number(v.value));
  });
}

export async function readOwnerTraffic(env, network=fetch) {
  if (!env.OWNER_GA4_SERVICE_ACCOUNT) return [null,null];
  try {
    const token = await tokenFor(env.OWNER_GA4_SERVICE_ACCOUNT,network);
    const response = await network(reportUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({dateRanges:periods,metrics:metrics.map(name=>({name}))})});
    if (response.ok) return parseOwnerTraffic(await response.json());
  } catch { /* Do not expose credentials, provider responses, or errors. */ }
  return [null,null];
}

export async function ownerTrafficPanel(env) {
  const [[recent,previous],actionCounts] = await Promise.all([readOwnerTraffic(env),readOwnerActionCounts(env)]);
  const format = new Intl.NumberFormat('pt-PT');
  const cell = number => Number.isSafeInteger(number) ? format.format(number) : 'Sem dados';
  const rows = labels.map((label,i)=>'<tr><th scope="row">'+label+'</th><td>'+cell(recent?.[i])+'</td><td>'+cell(previous?.[i])+'</td></tr>').join('');
  return new Response(`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Visitas do site | STUDIOSB6L</title><style>
  body{margin:0;background:#101827;color:#fff;font:1rem/1.5 system-ui,sans-serif}
  main{max-width:48rem;margin:auto;padding:1rem} section{border:1px solid #e1bf78;border-radius:12px;padding:clamp(.65rem,3vw,1.4rem);background:#0b1828}
  h1,a{color:#e1bf78}a{display:inline-flex;align-items:center;min-height:44px}a:focus-visible{outline:2px solid #fff}
  table{width:100%;border-collapse:collapse;font-size:clamp(.86rem,4vw,1rem)}td,th{text-align:left;padding:.45rem .22rem;border-bottom:1px solid #52616a}
  </style><main><a href="/administracao/">Voltar ao painel de administrador</a><h1>Visitas do site</h1>${ownerActionSummary(actionCounts,env.OWNER_COUNTER_MANUAL_BALANCE)}<section><h2>Google Analytics</h2>
  <p>Dados privados do Google Analytics. Hoje não entra na comparação.</p>
  ${recent||previous?`<table><thead><tr><th scope="col">Indicador</th><th scope="col">Últimos 7 dias completos</th><th scope="col">7 dias anteriores</th></tr></thead><tbody>${rows}</tbody></table>`:'<p>Não há números confirmados no painel neste momento. Consulta o relatório original abaixo.</p>'}
  <p><a href="https://analytics.google.com/" rel="noreferrer">Abrir Google Analytics</a></p></section></main></html>`,{headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
  }});
}
