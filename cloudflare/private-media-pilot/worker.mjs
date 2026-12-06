import {redeemPilotInvite} from './invite.mjs';
import {checkAuthRate} from '../auth-readiness.mjs';
import {resolveLabelRecordingAccess} from '../label-recording-access.mjs';
import {EXPORT_LIMIT} from '../raio-x-export/quota.mjs';
import {reserveMediaUseOnce} from '../raio-x-export/retry-safe-allowance.mjs';

export const PILOT_ORIGIN = 'https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const pages = new Map([
  ['/ensaio/', '/index.html'],
  ['/ensaio/portal.mjs', '/portal.mjs'],
  ['/ensaio/pilot.css', '/pilot.css'],
  ['/ensaio/local-video-renderer.mjs', '/local-video-renderer.mjs'],
  ['/ensaio/label/', '/label.html'],
  ['/ensaio/label-pilot.css', '/label-pilot.css'],
  ['/ensaio/label-pilot.mjs', '/label-pilot.mjs'],
  ['/ensaio/label-meter-dsp.mjs', '/label-meter-dsp.mjs'],
  ['/ensaio/label-followup.mjs', '/label-followup.mjs'],
  ['/ensaio/label-credits.mjs', '/label-credits.mjs'],
  ['/ensaio/raio-x/', '/raiox.html'],
  ['/ensaio/raiox-pilot.mjs', '/raiox-pilot.mjs'],
  ['/ensaio/raiox-dsp.mjs', '/raiox-dsp.mjs'],
  ['/ensaio/raiox-compose.mjs', '/raiox-compose.mjs'],
  ['/ensaio/raiox-zoom.js', '/raiox-zoom.js'],
  ['/ensaio/raiox-peak.js', '/raiox-peak.js'],
  ['/ensaio/raiox-layout.css', '/raiox-layout.css'],


]);
const entrance = '/ensaio/entrar/';
const entranceAssets = new Map([
  [entrance, '/login.html'],
  ['/ensaio/login.mjs', '/login.mjs'],
]);
const api = '/ensaio/api';
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), camera=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
};
const reply = (status, data) => Response.json(data, {status, headers});

// An empty HTTP POST can arrive as a zero-byte stream on the edge.
// Validate that it contains no bytes, even when Content-Length is missing.
async function emptyPost(request) {
  const size = request.headers.get('Content-Length');
  if (size !== null && size !== '0') return false;
  if (!request.body) return true;
  const reader = request.body.getReader();
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return true;
      if (value?.byteLength) {
        void reader.cancel().catch(() => {});
        return false;
      }
    }
  } finally { reader.releaseLock(); }
}

async function serveAsset(env, asset) {
  const response = await env.PILOT_ASSETS.fetch(new Request(PILOT_ORIGIN + asset));
  const resultHeaders = new Headers(response.headers);
  for (const [name, value] of Object.entries(headers)) resultHeaders.set(name, value);
  if (asset === '/label.html')
    resultHeaders.set('Permissions-Policy', 'microphone=(self), camera=(self)');
  if (asset === '/raiox.html')
    resultHeaders.set('Permissions-Policy', 'microphone=(), camera=()');
  return new Response(response.body, {status: response.status, headers: resultHeaders});
}

async function pilotLogin(request, env) {
  const limit = 2048;
  if (Number(request.headers.get('Content-Length')) > limit)
    return reply(413, {error: 'invalid_request'});
  if (!request.body) return reply(400, {error: 'invalid_request'});
  const input = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const {done, value} = await input.read();
      if (done) break;
      if (length + value.length > limit) {
        await input.cancel();
        return reply(413, {error: 'invalid_request'});
      }
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    input.releaseLock();
  }
  const contentType = request.headers.get('Content-Type') || '';
  if (contentType.split(';')[0].trim().toLowerCase() !== 'application/json')
    return reply(415, {ok: false});
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes.subarray(0, length)));
  } catch {
    return reply(400, {ok: false});
  }
  if (!data || !Object.hasOwn(data, 'code') || Object.keys(data).length !== 1)
    return reply(400, {ok: false});
  const cookie = await redeemPilotInvite(data.code, env);
  if (!cookie) return reply(401, {ok: false});
  return Response.json({ok: true}, {headers: {...headers, 'Set-Cookie': cookie}});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const asset = pages.get(url.pathname);
    const entryAsset = entranceAssets.get(url.pathname);
    const signIn = url.pathname === entrance && request.method === 'POST';
    const publicAsset = request.method === 'GET' && (entryAsset || url.pathname === '/ensaio/pilot.css');
    if (url.origin !== PILOT_ORIGIN || url.search || (!asset && !entryAsset && url.pathname !== api) ||
        env?.PRIVATE_MEDIA_PILOT_ENABLED !== 'true' || env.RX_PRIVATE_PILOT_ONLY !== 'true' ||
        env.LABEL_RECORDING_STAGING_ONLY !== 'true' || env.STOP_SERVICE !== 'false' ||
        env.PREVIEW_ISOLATED === 'true' || !env.PRIVATE_MEDIA_PILOT_ACCOUNT_ID)
      return reply(404, {error: 'not_available'});

    const origin = request.headers.get('Origin');
    const site = request.headers.get('Sec-Fetch-Site');
    if ((origin !== null && origin !== PILOT_ORIGIN) || (!publicAsset && site && !['same-origin', 'none'].includes(site)) ||
        request.headers.has('Authorization'))
      return reply(403, {error: 'access_denied'});
    if (request.method !== 'GET' && !(request.method === 'POST' &&
        (url.pathname === api || signIn) && origin === PILOT_ORIGIN && site === 'same-origin'))
      return reply(405, {error: 'method_not_allowed'});

    try {
      if (publicAsset) return await serveAsset(env, entryAsset || asset);
      if (!asset || url.pathname === '/ensaio/') {
        const rate = await checkAuthRate(request, env);
        if (rate) return reply(rate, {error: 'try_later'});
      }
      if (signIn) return await pilotLogin(request, env);
      // The mutating route has already verified the sandbox's exact origin.
      const cookie = request.headers.get('Cookie');
      const readRequest = new Request(PILOT_ORIGIN + api, {headers: cookie ? {Cookie: cookie} : {}});
      const accountId = await resolveLabelRecordingAccess(readRequest, env);
      if (!accountId || accountId !== env.PRIVATE_MEDIA_PILOT_ACCOUNT_ID)
        return reply(403, {error: 'access_denied'});
      if (asset) return await serveAsset(env, asset);
      const now = new Date();
      const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
      const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
      if (request.method === 'GET') {
        const row = await env.DB.prepare(
          'SELECT used FROM rx_export_quota WHERE account_id=? AND period_start=? AND period_end=?'
        ).bind(accountId, start, end).first();
        return reply(200, {ok: true, remaining: EXPORT_LIMIT - (row?.used ?? 0)});
      }
      const action = request.headers.get('X-Pilot-Action');
      const operation = request.headers.get('X-Pilot-Operation');
      if (!['rx', 'studio_finalize'].includes(action) || !await emptyPost(request))
        return reply(400, {error: 'invalid_operation'});
      // This sandbox counts an MP3 or WAV export as one Business use. The browser
      // processes the selected source. No source format is sent to the server.
      const receipt = await reserveMediaUseOnce(env.DB, {
        accountId, ambassadorActive: false, action, format: action === 'rx' ? 'wav' : undefined,
        subscription: {accountId, source: 'verified_subscription', status: 'active_paid',
          tier: 'PRO_BUSINESS', monthlyQuotaPeriodStart: start, monthlyQuotaPeriodEnd: end},
        now: now.getTime(),
      }, operation);
      return reply(receipt.ok ? 200 : receipt.reason === 'quota_exhausted' ? 409 :
        receipt.reason === 'try_later' ? 503 : 400, receipt);
    } catch {
      return reply(503, {error: 'try_later'});
    }
  },
};
