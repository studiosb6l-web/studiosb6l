import {ACCOUNT_ORIGIN, WEBSITE_ORIGIN} from '../auth-origins.mjs';
import {authorize} from '../authorization-policy.mjs';
import {checkAuthRate} from '../auth-readiness.mjs';
import {loadPaidMembership} from '../paid-subscription-store.mjs';
import {loadActiveAmbassadorGrant} from '../ambassador-entitlement-store.mjs';
import {professionalAdmissionWaiverOpen} from '../professional-admission-policy.mjs';
import {resolveSession} from '../session-guard.mjs';
import {som2030HandoffSession} from '../som2030-handoff-session.mjs';
import {verifiedStudioOwner} from '../stems/admin.mjs';
import {STUDIO_ASSET_PREFIX,stemsEnabled} from '../stems/routes.mjs';
import {BUSINESS_LIMIT, businessUses, monthlyWindow, reserveBusinessUse, readMp3AnalysisReceipt} from './allowance.mjs';
import {labelTrial,labelTrialEligible,labelTrialMode} from './label-free-trial.mjs';

const lobby = '/estudio/';
const studios = {
  label: {
    flag:'LABEL_RECORDING_ENABLED', title:'Label · Estúdio de gravação', preview:'/label/',
    action:'studio_finalize', page:'label.html', files:[
      'label-pilot.css','label-pilot.mjs','label-followup.mjs','label-credits.mjs','label-meter-dsp.mjs','label-pcm-worklet.mjs',
      'b6l-seal.mjs','b6l-seal-verify.mjs',
    ],
  },
  'raio-x': {
    flag:'RAIO_X_PERSONAL_ENABLED', title:'Raio-X · A minha música', preview:'/raio-x/estudio/',
    action:'rx', page:'raiox.html', files:[
      'raiox-pilot.mjs','raiox-dsp.mjs','raiox-compose.mjs','raiox-layout.css',
      'raiox-zoom.js','raiox-peak.js','local-video-renderer.mjs',
    ],
  },
};
const headers = {
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Permissions-Policy':'microphone=(), camera=()',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
};
const somAssets = new Set([
  'som2030-panel.mjs','som2030-panel.css','som2030-dsp.mjs','som2030-worker.mjs','som2030-tonal-qa.mjs',
  'true-peak.js',
]);
const somMode = env => env.SOM2030_PRIVATE_PILOT;
const somEnabled = env => ['owner','true'].includes(somMode(env));
const somAllowed = (env,owner) => somMode(env)==='true'||(somMode(env)==='owner'&&owner);
async function somFlags(env,request,studio,owner=false){
  if(!somAllowed(env,owner))return {};
  // No raw cookie token, account ID, or reusable authentication credential
  // is exposed. Only a scoped session tag binds the short-lived local handoff.
  const key=studio===studios.label&&env.STEMS_MODE==='browser'&&stemsEnabled(env)
    ? await som2030HandoffSession(request) : null;
  return {som2030:true,som2030Mesa:!!key,...(key?{som2030HandoffSession:key}:{})};
}
const json = (status,reason) => Response.json({ok:false,reason},{status,headers});
function businessQuotaPanel(result, now) {
  if (result.ok) return {...result, limit:BUSINESS_LIMIT, used:BUSINESS_LIMIT-result.remaining};
  if (result.reason==='quota_exhausted')
    return {...result, limit:BUSINESS_LIMIT, used:BUSINESS_LIMIT, remaining:0, endsAt:monthlyWindow(now)[1]};
  return result;
}
const active = (env,studio,owner=false) => env[studio.flag]==='true' &&
  (owner||env.PAID_SUBSCRIPTIONS_VERIFIED==='true') && env.STOP_SERVICE!=='true' &&
  env.PREVIEW_ISOLATED!=='true' && !!env.DB && !!env.STUDIO_MEDIA_ASSETS;
const account = '<a href="/conta/">Entrar na minha conta</a>';
const plans = `<a href="${WEBSITE_ORIGIN}/#b6l-membership-preview">Ver planos</a>`;
const register = `<a href="${WEBSITE_ORIGIN}/conta/#registration-panel">Criar conta profissional</a>`;
const registerLabelTrial = `<a href="${WEBSITE_ORIGIN}/conta/#registration-panel">Criar conta profissional gratuita</a>`;

const navigationStyle = "body{margin:0;background:#081222;color:#faf3e6;font:1rem/1.6 system-ui}main{max-width:38rem;margin:auto;padding:2rem 1.25rem}h1{color:#f4cd82;font:2rem Georgia,serif}a{color:#ffe0a6;text-underline-offset:.2em}a:focus-visible{outline:2px solid #fff;outline-offset:3px}main a[href]::after{content:\"Entra aqui →\";content:\"Entra aqui →\" / \"\";display:inline-block;margin-inline-start:.5em;font:700 .75rem/1.2 system-ui,sans-serif;border-block-end:1px solid currentColor;vertical-align:baseline}";
const navigationHeaders = {
  ...headers,
  'Content-Type':'text/html; charset=utf-8',
  'Content-Security-Policy':headers['Content-Security-Policy'].replace("style-src 'self'","style-src 'unsafe-inline'"),
};

function page(status,title,content) {
  return new Response(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | STUDIOSB6L</title><style>${navigationStyle}</style></head><body><main><h1>${title}</h1>${content}</main></body></html>`,{
    status,headers:navigationHeaders,
  });
}

async function emptyBody(request) {
  const length = request.headers.get('Content-Length');
  if (length !== null && length !== '0') return false;
  if (!request.body) return true;
  const reader = request.body.getReader();
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return true;
      if (value.byteLength) {
        void reader.cancel().catch(()=>{});
        return false;
      }
    }
  } finally { reader.releaseLock(); }
}

const intermediateRxActive = env => env.RAIO_X_INTERMEDIATE_ENABLED==='true';
async function trialEligibleForSession(env,session){
  if(!await labelTrialEligible(env.DB,session))return false;
  // Checkout is not offered for active Ambassador grants. Preserve any studio
  // exception checked through the existing membership path above the trial.
  return session.role==='visitor'||!await loadActiveAmbassadorGrant(env,session.userId);
}

export async function studioAccountAvailability(env, session, {owner=false}={}) {
  if (!owner && (!authorize(session,'profile:read') || ['visitor','owner'].includes(session.role))) return [];
  const available=Object.keys(studios).filter(id=>active(env,studios[id],owner));
  const mesa=stemsEnabled(env) && (owner || env.STEMS_PILOT_ONLY!=='true' || env.STEMS_PILOT_ACCOUNT_ID===session.userId);
  if (!available.length && !mesa) return [];
  if (!owner) {
    const membership=await loadPaidMembership(session.userId,env,Date.now(),{studio:true});
    if (membership?.plan==='MASTER_PRO'&&intermediateRxActive(env)) return available.includes('raio-x')?['raio-x']:[];
    if (!membership&&available.includes('label')&&labelTrialMode(env,session)&&await trialEligibleForSession(env,session))return ['label'];
    if (membership?.plan!=='PRO_BUSINESS') return [];
  }
  return mesa ? [...available,'stems'] : available;
}
export function studioAccountLinks(env) {
  return Object.entries(studios).filter(([,studio])=>active(env,studio,true))
    .map(([id,studio])=>`<p hidden data-account-tool="${id}"><a href="${lobby}${id}/">${studio.title}</a></p>`).join('')+
    (stemsEnabled(env)?'<p hidden data-account-tool="stems"><a href="/estudio/stems/">Mesa de Stems &amp; Master</a></p>':'');
}

export async function studioMedia(request,env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (url.origin!==ACCOUNT_ORIGIN || request.headers.has('Authorization')) return json(404,'not_available');
  const origin = request.headers.get('Origin');
  if (origin && origin!==ACCOUNT_ORIGIN) return json(403,'origin_not_allowed');
  if (path===lobby) {
    if (request.method!=='GET') return json(405,'method_not_allowed');
    const chosen = url.searchParams.get('sala');
    const selected = Object.hasOwn(studios,chosen) ? [[chosen,studios[chosen]]] : Object.entries(studios);
    const links = selected.map(([id,studio])=>active(env,studio)
      ? `<p><a href="${lobby}${id}/">Abrir ${studio.title}</a></p>`
      : `<p>${studio.title} está temporariamente indisponível. <a href="${WEBSITE_ORIGIN}${studio.preview}">Ver a página pública</a></p>`).join('');
    return page(selected.some(([,studio])=>active(env,studio))?200:503,'Estúdios STUDIOSB6L',
      links+`<p>${account} · ${register} · ${plans}</p>`);
  }

  const [,id,file] = /^\/estudio\/(label|raio-x)\/([^/]*)$/.exec(path)??[];
  if (!id || url.search) return json(404,'not_available');
  const studio = studios[id];
  const api = file==='acesso';
  const somPair=somEnabled(env)&&id==='raio-x'&&file==='master-pair-dsp.mjs';
  const somShared=somEnabled(env)&&(somAssets.has(file)||somPair);
  const somLabel=somEnabled(env)&&id==='label'&&file==='som2030-label-transfer.mjs';
  if (!api && file && !studio.files.includes(file) && !somShared && !somLabel) return json(404,'not_available');
  if (request.method!=='GET' && !(api && request.method==='POST')) return json(405,'method_not_allowed');
  if (request.method==='POST' && origin!==ACCOUNT_ORIGIN) return json(403,'origin_not_allowed');
  if (!active(env,studio,true)) return json(503,'studio_unavailable');
  try {
    if (api || !file) {
      const rate = await checkAuthRate(request,env,'studio');
      if (rate) return json(rate,'try_later');
    }
    const session = await resolveSession(request,env);
    const studioOwner = await verifiedStudioOwner(session,env);
    if (!active(env,studio,studioOwner)) return json(503,'studio_unavailable');
    const now = Date.now();
    const professionalAccess=!studioOwner&&authorize(session,'profile:read')&&!['owner','visitor'].includes(session.role);
    // Evaluate the existing paid/approved studio route first, including exceptions.
    const membership=professionalAccess?await loadPaidMembership(session.userId,env,now,{studio:true}):null;
    const trialMode=id==='label'?labelTrialMode(env,session):null;
    const trialAccess=!studioOwner&&!membership&&!!trialMode&&await trialEligibleForSession(env,session);
    if (!studioOwner&&!trialAccess&&!professionalAccess) {
      const confirmedFreeRegistration=trialMode==='public'&&professionalAdmissionWaiverOpen(env)&&env.PROFESSIONAL_ADMISSION_FREE_PUBLIC==='true';
      return !file ? page(401,studio.title,`<p>${confirmedFreeRegistration?'Entra com a tua conta. Para experimentar e poder subscrever depois na mesma conta, escolhe a conta profissional gratuita.':'Entra com a tua conta profissional.'}</p><p>${account} · ${confirmedFreeRegistration?registerLabelTrial:register}</p>`)
        : json(401,'sign_in_required');
    }
    if(somPair&&!studioOwner)return json(404,'not_available');
    if((somShared||somLabel)&&(trialAccess||!somAllowed(env,studioOwner)))return json(404,'not_available');
    const mp3Only = !studioOwner&&membership?.plan==='MASTER_PRO'&&id==='raio-x'&&intermediateRxActive(env);
    if (!studioOwner&&!trialAccess&&!mp3Only&&membership?.plan!=='PRO_BUSINESS') {
      const otherPlan = ['PRO','MASTER_PRO'].includes(membership?.plan);
      const message = otherPlan ? 'A regra de utilização do teu plano ainda está por definir.'
        : 'É necessária a inscrição profissional paga e uma subscrição confirmada.';
      return !file ? page(403,studio.title,`<p>${message}</p><p>${account} · ${plans}</p>`)
        : json(403,otherPlan?'plan_allowance_pending':'paid_subscription_required');
    }
    if (api) {
      if(trialAccess){
        if(request.method==='GET')return Response.json(await labelTrial(env.DB,session.userId,now,{role:session.role}),{headers});
        const action=request.headers.get('X-Label-Trial-Action');
        const operation=request.headers.get('X-Studio-Operation');
        if(!action||!operation||!await emptyBody(request))return json(400,'invalid_trial_operation');
        const result=await labelTrial(env.DB,session.userId,now,{role:session.role,action,operation});
        const status=result.ok?200:result.reason==='invalid_trial_operation'?400:result.reason==='sign_in_required'?403:409;
        return Response.json(result,{status,headers});
      }
      if(request.method==='POST'&&request.headers.has('X-Label-Trial-Action'))return json(400,'invalid_operation');
      if (studioOwner) {
        if(request.method==='POST'&&!await emptyBody(request))return json(400,'invalid_operation');
        return Response.json({ok:true,unlimited:true,remaining:null,endsAt:null,...await somFlags(env,request,studio,true)},{headers});
      }
      const operation=request.headers.get('X-Studio-Operation');
      const format=request.headers.get('X-Studio-Format');
      const policy=mp3Only?{mp3Only:true,chargeOnAnalysis:true}:{};
      const status = {quota_exhausted:409,operation_required:409,operation_mismatch:409,try_later:503,paid_subscription_required:403};
      if (request.method==='GET') {
        if(id==='raio-x'&&operation&&format==='mp3'){
          const receipt=await readMp3AnalysisReceipt(env.DB,session.userId,operation,now,intermediateRxActive(env));
          return Response.json({...businessQuotaPanel(receipt,now),...policy},{status:receipt.ok?200:(status[receipt.reason]??400),headers});
        }
        return Response.json({...businessQuotaPanel(await businessUses(env.DB,session.userId,now),now),...await somFlags(env,request,studio),...policy},{headers});
      }
      if (!await emptyBody(request)) return json(400,'invalid_operation');
      if(mp3Only&&format!=='mp3')return json(415,'mp3_required');
      const reservationNow = Date.now();
      const result = await reserveBusinessUse(env.DB,session.userId,studio.action,operation,reservationNow,{format:id==='raio-x'&&format==='mp3'?'mp3':'wav',intermediateEnabled:intermediateRxActive(env)});
      return Response.json({...businessQuotaPanel(result,reservationNow),...await somFlags(env,request,studio),...policy},{status:result.ok?200:(status[result.reason]??400),headers});
    }
    // Reuse the canonical, bundled Mesa engine. This is a private studio asset
    // request after entitlement checks, not a public /__stems_package route.
    const binding = somShared ? env.STEMS_ASSETS||env.STUDIO_MEDIA_ASSETS : env.STUDIO_MEDIA_ASSETS;
    const assetPath = somShared ? (env.STEMS_ASSETS?'/':STUDIO_ASSET_PREFIX)+file : '/'+(file||studio.page);
    const asset = await binding.fetch(new Request(ACCOUNT_ORIGIN+assetPath));
    const outgoing = new Headers(asset.headers);
    if (file.endsWith('.mjs') || file.endsWith('.js')) outgoing.set('Content-Type','text/javascript; charset=utf-8');
    if (somShared&&file.endsWith('.css')) outgoing.set('Content-Type','text/css; charset=utf-8');
    for (const [name,value] of Object.entries(headers)) outgoing.set(name,value);
    if (!file && id==='label') outgoing.set('Permissions-Policy',trialAccess?'microphone=(self), camera=()':'microphone=(self), camera=(self)');
    return new Response(asset.body,{status:asset.status,headers:outgoing});
  } catch {
    return json(503,'try_later');
  }
}
