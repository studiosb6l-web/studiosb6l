import {checkAuthRate} from './auth-readiness.mjs';
import {resolveLabelRecordingAccess} from './label-recording-access.mjs';

export const LABEL_STAGING_PATH = '/api/label/staging-access';
const STAGING_ORIGIN = 'https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const HEADERS = {
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff',
  'Vary':'Cookie, Origin, Sec-Fetch-Site',
};
const unavailable = status => Response.json({success:false}, {status, headers:HEADERS});

// Read-only readiness probe. It does not expose a recorder, account information,
// media, provider IDs or quota controls. No production host is accepted.
export async function labelStagingEntry(request,env={}) {
  const url = new URL(request.url);
  if (url.origin !== STAGING_ORIGIN || url.pathname !== LABEL_STAGING_PATH ||
      env.LABEL_RECORDING_STAGING_ONLY !== 'true' ||
      env.LABEL_RECORDING_GATE_ENABLED !== 'true' ||
      env.PAID_SUBSCRIPTIONS_VERIFIED !== 'true' || env.AMBASSADOR_ENABLED !== 'true' ||
      env.STOP_SERVICE !== 'false' || env.PREVIEW_ISOLATED === 'true' || !env.DB) return unavailable(404);
  if (request.method !== 'GET') return unavailable(405);
  if (url.search) return unavailable(400);
  const origin = request.headers.get('Origin');
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if ((origin !== null && origin !== STAGING_ORIGIN) ||
      (fetchSite !== null && !['same-origin','none'].includes(fetchSite)) ||
      request.headers.has('Authorization')) return unavailable(403);
  const limited = await checkAuthRate(request,env);
  if (limited) return unavailable(limited);
  const accountId = await resolveLabelRecordingAccess(request,env);
  return accountId ? Response.json({success:true,allowed:true,recordingEnabled:false},
    {status:200,headers:HEADERS}) : unavailable(403);
}
