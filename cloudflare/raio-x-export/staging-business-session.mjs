import {resolveSession} from '../session-guard.mjs';

const origin='https://studiosb6l-artists-api-sandbox.studiosb6l.workers.dev';
const path='/api/rx-export';

// Only for the isolated paid-tool pilot. Keep the public authentication origin
// allowlist unchanged. The caller still checks entitlement and quota server-side.
export async function resolveStagedRxBusinessSession(request,env) {
 const u=new URL(request.url);
 if(u.origin!==origin||u.pathname!==path||u.search||request.method!=='POST'||
    request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')!=='same-origin'||
    request.headers.has('Authorization')||env?.RX_PRIVATE_PILOT_ONLY!=='true'||
    env.LABEL_RECORDING_STAGING_ONLY!=='true'||env.PAID_SUBSCRIPTIONS_VERIFIED!=='true'||
    env.AMBASSADOR_ENABLED!=='true'||env.STOP_SERVICE!=='false'||env.PREVIEW_ISOLATED==='true')return null;
 const cookie=request.headers.get('Cookie');
 if(!cookie)return null;
 // The mutating route has already verified the sandbox's exact origin and
 // method. Use only its HttpOnly cookie for the read-only session lookup.
 return resolveSession(new Request(origin+path,{headers:{Cookie:cookie}}),env);
}
