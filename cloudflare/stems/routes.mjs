import {resolveSession} from '../session-guard.mjs';
import {authorize} from '../authorization-policy.mjs';
import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../auth-origins.mjs';
import {checkAuthRate} from '../auth-readiness.mjs';
import {accountStemsAllowance,adminAllowance,deny,UUID_V4,beginSeparation,finishSeparation} from './allowance.mjs';
import {som2030HandoffSession} from '../som2030-handoff-session.mjs';
import {verifiedStudioOwner} from './admin.mjs';

export const upgradeUrl=WEBSITE_ORIGIN+'/#b6l-membership-preview';
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
const headers={...privateHeaders,'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"};
const browserHeaders={...headers,
  'Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self'; connect-src 'self'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
  'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin'
};
const codes={invalid_operation:400,sign_in_required:401,pro_business_required:403,operation_required:403,operation_expired:409,quota_exhausted:429,try_later:503};
const json=(status,obj)=>Response.json(obj,{status,headers});
const notAvailable=()=>json(503,deny('try_later'));
const links=[['/estudio/raio-x/','RAIO-X'],['/estudio/label/','LABEL'],['/estudio/stems/','Mesa de Stems &amp; Master']];
const assetNames=new Set(['index.html','true-peak.js','som2030-mesa.mjs','som2030-panel.mjs','som2030-panel.css','som2030-dsp.mjs','som2030-worker.mjs','som2030-tonal-qa.mjs','ui.js','engine.js','delivery.js','integration.js','console.js','gate.js','auto-eq.js','style-metadata.js','ui-locale.js','wav-formats.js','zip-transport.js','export-init.js','main.css','console.css','raiox-opera-house.webp']);
const privateSomAsset=path=>/^\/estudio\/stems\/(?:som2030-(?:mesa\.mjs|panel\.(?:mjs|css)|dsp\.mjs|worker\.mjs|tonal-qa\.mjs)|true-peak\.js)$/.test(path);
const accompanimentAssets=new Map([
  ['acompanhamento.html','text/html; charset=utf-8'],['acompanhamento.css','text/css; charset=utf-8'],
  ...['acompanhamento.mjs','acompanhamento-analyze.mjs','acompanhamento-export.mjs','acompanhamento-quality.mjs'].map(x=>[x,'text/javascript; charset=utf-8']),
  ['assets/acompanhamento/manifest.json','application/json; charset=utf-8'],
  ...['piano','violin','strings','brass','synth','percussion'].map(x=>['assets/acompanhamento/'+x+'.wav','audio/wav'])
]);
const browserAssets=new Map([
  ...accompanimentAssets,
  ['local-mode.js','text/javascript; charset=utf-8'],
  ['local-encoding-lame.js','text/javascript; charset=utf-8'],
  ['local-encoding.js','text/javascript; charset=utf-8'],
  ['local-encoding-lame-source.tar.gz','application/gzip'],
  ['local-encoding-license.txt','text/plain; charset=utf-8'],
  ['open-source-notices.txt','text/plain; charset=utf-8'],
  ['local-separator.js','text/javascript; charset=utf-8'],
  ['local-separation-worker.js','text/javascript; charset=utf-8'],
  ['assets/local-model.json','application/json; charset=utf-8'],
  ['assets/ort.wasm.min.mjs','text/javascript; charset=utf-8'],
  ['assets/ort-wasm-simd-threaded.mjs','text/javascript; charset=utf-8'],
  ['assets/ort-wasm-simd-threaded.wasm','application/wasm'],
  ...Array.from({length:7},(_,i)=>[`assets/htdemucs-6s.onnx.part${i}`,'application/octet-stream'])
]);
export const STUDIO_ASSET_PREFIX="/__stems_package/";
const selectedAssets=env=>env.STEMS_ASSETS??(env.STEMS_MODE==="browser"?env.STUDIO_MEDIA_ASSETS:null);
export function stemsEnabled(env) {
  return env.STEMS_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'&&
    !!env.DB&&typeof selectedAssets(env)?.fetch==='function'&&
    (env.STEMS_MODE==='browser'||env.STEMS_MODE==='engine'&&typeof env.STEMS_ENGINE_KEY==='string'&&env.STEMS_ENGINE_KEY.length>=32&&typeof env.STEMS_ENGINE?.fetch==='function');
}
const gateCopy={
  pt:['Entra na tua conta para continuar.','Entrar','Esta ferramenta é exclusiva do plano PRO BUSINESS.','Ver planos e fazer upgrade'],
  en:['Sign in to your account to continue.','Sign in','This tool is exclusive to PRO BUSINESS.','View plans and upgrade'],
  es:['Inicia sesión para continuar.','Iniciar sesión','Esta herramienta es exclusiva de PRO BUSINESS.','Ver planes y mejorar mi plan'],
  fr:['Connectez-vous pour continuer.','Se connecter','Cet outil est réservé à PRO BUSINESS.','Voir les offres et changer de formule'],
  de:['Melde dich an, um fortzufahren.','Anmelden','Dieses Werkzeug ist ausschließlich mit PRO BUSINESS verfügbar.','Tarife ansehen und wechseln'],
  ja:['続けるにはログインしてください。','ログイン','この機能はPRO BUSINESS専用です。','プランとアップグレードを見る'],
  zh:['请登录账户以继续。','登录','此工具仅限 PRO BUSINESS 订阅用户使用。','查看并升级套餐'],
  ar:['سجّل الدخول للمتابعة.','تسجيل الدخول','هذه الأداة حصرية لخطة PRO BUSINESS.','عرض الخطط والترقية'],
  ru:['Войдите в аккаунт, чтобы продолжить.','Войти','Этот инструмент доступен только на тарифе PRO BUSINESS.','Посмотреть тарифы и перейти на другой план'],
  uk:['Увійдіть до облікового запису, щоб продовжити.','Увійти','Цей інструмент доступний лише в плані PRO BUSINESS.','Переглянути тарифи й оновити план']
};
function information(status,requested) {
  const lang=Object.hasOwn(gateCopy,requested)?requested:'en';
  const [signin,enter,limited,upgrade]=gateCopy[lang];
  const content=status===401?`<p>${signin}</p><p><a href="/conta/">${enter}</a></p>`:
    `<p>${limited}</p><p><a href="${upgradeUrl}">${upgrade}</a></p>`;
  return page(status,'Mesa de Stems &amp; Master',content,lang);
}
function page(status,title,content,lang='pt') {
  return new Response(`<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><main><h1>${title}</h1>${content}</main>`,{
    status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}
  });
}
async function emptyBody(request){
  if(!request.body)return true;
  const r=request.body.getReader();
  try{for(;;){const {done,value}=await r.read();if(done)return true;if(value?.length){void r.cancel().catch(()=>{});return false;}}}
  finally{r.releaseLock();}
}
export async function stemsRoutes(request,env) {
  const url=new URL(request.url),path=url.pathname,origin=request.headers.get('Origin');
  const adminPanel=path==='/administracao/painel-audio/';
  const resultPage=/^\/api\/stems\/result\/[A-Za-z0-9_-]{20,50}(\/release)?$/.exec(path);
  const zipDownload=/^\/api\/stems\/zip\/download\/[A-Za-z0-9_-]{20,60}$/.test(path);
  const zipWrite=/^\/api\/stems\/zip\/(start|part|finish|cancel)$/.test(path);
  const bridge=Boolean(resultPage||zipDownload||zipWrite);
  const safeQuery=!url.search||(path==='/estudio/stems/'&&/^\?lang=(pt|en|es|fr|de|ja|zh|ar|ru|uk)$/.test(url.search))
      ||(resultPage&&!resultPage[1]&&url.search.length<=160)
      ||(zipDownload&&url.searchParams.size===1&&UUID_V4.test(url.searchParams.get('op')??''));
  if(url.origin!==ACCOUNT_ORIGIN||request.headers.has('Authorization')||!safeQuery)return json(404,deny('not_available'));
  if(origin&&origin!==ACCOUNT_ORIGIN||request.method==='POST'&&origin!==ACCOUNT_ORIGIN)return json(403,deny('origin_not_allowed'));
  const somAccess=path==='/api/stems/som2030-access';
  const api=somAccess?'som-access':path==='/api/stems/status'?'status':path==='/api/stems/use'?'use':path==='/api/stems/separate'?'separate':path==='/api/stems/mp3'?'mp3':bridge?'bridge':null;
  const browserOnly=env.STEMS_MODE==='browser';
  const acceptsWav=api==='separate'||api==='mp3';
  const somMode=env.SOM2030_PRIVATE_PILOT;
  const somAvailable=browserOnly&&['owner','true'].includes(somMode);
  // In browser mode these endpoints do not exist; reject before reading a body,
  // resolving a session, charging an allowance or making any upstream request.
  if((somAccess||privateSomAsset(path))&&!somAvailable)return json(404,deny('not_available'));
  if(browserOnly&&(acceptsWav||bridge))return json(404,deny('not_available'));
  const privateAsset=path.startsWith('/estudio/stems/')?(path.slice('/estudio/stems/'.length)||'index.html'):null;
  const browserAssetType=browserOnly?browserAssets.get(privateAsset):null;
  const accompanimentMode=env.ACCOMPANIMENT_BROWSER_MODE;
  const isAccompanimentAsset=accompanimentAssets.has(privateAsset);
  if(isAccompanimentAsset&&(!browserOnly||!['owner','customers'].includes(accompanimentMode)))return json(404,deny('not_available'));
  if(!api&&!adminPanel&&!assetNames.has(privateAsset)&&!browserAssetType)return json(404,deny('not_available'));
  const method=api==='use'||acceptsWav||zipWrite||resultPage?.[1]?'POST':'GET';
  if(request.method!==method)return json(405,deny('method_not_allowed'));
  if(env.PREVIEW_ISOLATED==='true'||env.STOP_SERVICE==='true'||(!adminPanel&&!stemsEnabled(env)))return notAvailable();
  try {
    if((api&&!bridge)||privateAsset==='index.html'||adminPanel) {
      const rate=await checkAuthRate(request,env,'studio'); if(rate)return json(rate,deny('try_later'));
    }
    const session=await resolveSession(request,env);
    const owner=await verifiedStudioOwner(session,env);
    const somAllowed=somAvailable&&(owner||somMode==='true');
    const accompanimentAllowed=browserOnly&&(accompanimentMode==='customers'||accompanimentMode==='owner'&&owner);
    if(isAccompanimentAsset&&!accompanimentAllowed)return json(404,deny('not_available'));
    if(adminPanel)return owner?page(200,'Painéis de produção',`<p>Administração · sem quotas de plano.</p><nav>${links.map(([href,title])=>`<p><a href="${href}">${title}</a></p>`).join('')}</nav>`):json(403,deny('admin_required'));
    if(!authorize(session,'profile:read')&&!authorize(session,'opportunities:read'))return privateAsset==='index.html'?information(401,url.searchParams.get('lang')):json(401,deny('sign_in_required'));
    if((somAccess||privateSomAsset(path))&&!somAllowed)return json(404,deny('not_available'));
    // First production rollout stays restricted. The single allowlisted ID must
    // still pass the ordinary paid entitlement check below; it grants no plan.
    if(env.STEMS_PILOT_ONLY==='true'&&!owner&&
      (typeof env.STEMS_PILOT_ACCOUNT_ID!=='string'||!env.STEMS_PILOT_ACCOUNT_ID||session.userId!==env.STEMS_PILOT_ACCOUNT_ID)) {
      return privateAsset==='index.html'?page(503,'Stems &amp; Master Desk',
        '<p>Audio processing is not yet available. The <a href="'+WEBSITE_ORIGIN+'/mesa-de-stems/">public presentation</a> is open.</p>','en'):
        notAvailable();
    }
    const operationId=zipDownload?url.searchParams.get('op'):request.headers.get('X-Studio-Operation');
    if((api==='use'||acceptsWav||bridge||somAccess&&operationId!==null)&&!UUID_V4.test(operationId??''))return json(400,deny('invalid_operation'));
    if(api==='use'&&!await emptyBody(request))return json(400,deny('invalid_operation'));
    if(acceptsWav&&(request.headers.get('Content-Type')!=='audio/wav'||!request.body))return json(415,deny('wav_required'));
    // Preview fixtures are not usable in this production Worker. A real entitlement
    // comes from the existing verified payment/admission D1 ledger.
    const entitlement=owner?adminAllowance():session.role==='owner'||env.PAID_SUBSCRIPTIONS_VERIFIED!=='true'?
      deny('pro_business_required'):await accountStemsAllowance(env.DB,session.userId,{mode:somAccess?(operationId?'receipt':'status'):(api==='mp3'||bridge)?'separate':(api??'status'),operationId,browserOnly});
    if(!entitlement.ok){
      const upgrade=entitlement.error==='pro_business_required';
      return privateAsset==='index.html'&&upgrade?information(403,url.searchParams.get('lang')):json(codes[entitlement.error]??503,upgrade?{...entitlement,upgradeUrl}:entitlement);
    }
    if(somAccess){
      if(operationId)return json(200,{ok:true,som2030:true});
      const binding=await som2030HandoffSession(request);
      return binding?json(200,{ok:true,som2030:true,som2030HandoffSession:binding}):json(401,deny('sign_in_required'));
    }
    if(api==='status'||api==='use')return json(200,browserOnly?{...entitlement,mode:'browser',...(somAllowed?{som2030:true}:{}),...(accompanimentAllowed?{accompaniment:true,accompanimentOwner:owner}:{})}:entitlement);
    if(api==='bridge'){
      // The private binding must authenticate the Worker and bind temporary handles
      // to the trusted principal. No browser cookie or incoming identity header is copied.
      const proxied=new Headers({'X-B6L-Engine-Key':env.STEMS_ENGINE_KEY,'X-B6L-Account':String(session.userId),'X-B6L-Role':owner?'ADMIN':'PRO_BUSINESS'});
      if(operationId)proxied.set('X-Studio-Operation',operationId);
      for(const field of ['Content-Type','X-B6L-Zip','X-B6L-Entry','X-B6L-Offset','X-B6L-Final']){
        const v=request.headers.get(field);if(v)proxied.set(field,v);
      }
      const target='https://stems-engine.internal'+path+(zipDownload?'':url.search);
      const init={method,headers:proxied};
      if(method==='POST'&&request.body)Object.assign(init,{body:request.body,duplex:'half'});
      const engine=await env.STEMS_ENGINE.fetch(new Request(target,init));
      const out=new Headers(headers);
      for(const field of ['Content-Type','Content-Disposition','Content-Length']){
        const v=engine.headers.get(field);if(v)out.set(field,v);
      }
      return new Response(engine.body,{status:engine.status,headers:out});
    }
    if(api==='mp3'){
      // Uses the same approved operation receipt, without a new debit or
      // any reservation of the separation engine's one-success lease.
      const len=request.headers.get('Content-Length');
      if(len&&(!/^\d{1,9}$/.test(len)||Number(len)<=44))return json(400,deny('invalid_wav'));
      if(len&&Number(len)>103942144)return json(413,deny('wav_too_large'));
      const engineHeaders={'Content-Type':'audio/wav','X-B6L-Engine-Key':env.STEMS_ENGINE_KEY,'X-B6L-Account':String(session.userId),'X-B6L-Role':owner?'ADMIN':'PRO_BUSINESS','X-Studio-Operation':operationId};
      if(len)engineHeaders['X-B6L-Wav-Length']=len;
      const engine=await env.STEMS_ENGINE.fetch(new Request('https://stems-engine.internal/api/mp3',{
        method:'POST',headers:engineHeaders,body:request.body,duplex:'half'}));
      if(!engine.ok||engine.headers.get('Content-Type')!=='audio/mpeg') {
        void engine.body?.cancel().catch(()=>{});
        const errors={400:'invalid_wav',408:'wav_timeout',413:'wav_too_large',415:'wav_required',422:'invalid_wav',429:'try_later'};
        return errors[engine.status]?json(engine.status,deny(errors[engine.status])):json(503,deny('engine_unavailable'));
      }
      const out=new Headers({...headers,'Content-Type':'audio/mpeg','Content-Disposition':'attachment; filename="Master-aprovado.mp3"'});
      for(const field of ['X-Audio-True-Peak-dBTP','X-Audio-Peak-Gain-dB']){
        const v=engine.headers.get(field);if(v&&/^-?(?:inf|\d+(?:\.\d+)?)$/.test(v))out.set(field,v);
      }
      return new Response(engine.body,{headers:out});
    }
    if(api==='separate'){
      // An existing receipt funds one successful separation, without another
      // debit for that job. Failed runs release their lease for a safe retry.
      const lease=owner?null:await beginSeparation(env.DB,session.userId,operationId);
      if(!owner&&!lease)return json(409,deny('separation_already_started'));
      try{
        const engine=await env.STEMS_ENGINE.fetch(new Request('https://stems-engine.internal/api/separar',{method:'POST',
          headers:request.headers.get('X-B6L-Paged')==='1'?{'Content-Type':'audio/wav','X-B6L-Paged':'1','X-B6L-Engine-Key':env.STEMS_ENGINE_KEY,'X-B6L-Account':String(session.userId),'X-B6L-Role':owner?'ADMIN':'PRO_BUSINESS','X-Studio-Operation':operationId}:{'Content-Type':'audio/wav','X-B6L-Engine-Key':env.STEMS_ENGINE_KEY,'X-B6L-Account':String(session.userId),'X-B6L-Role':owner?'ADMIN':'PRO_BUSINESS','X-Studio-Operation':operationId},body:request.body,duplex:'half'}));
        if(!engine.ok) {
          if(lease)await finishSeparation(env.DB,session.userId,operationId,lease,false);
          return json(503,deny('engine_unavailable'));
        }
        if(lease&&!await finishSeparation(env.DB,session.userId,operationId,lease,true)) {
          void engine.body?.cancel().catch(()=>{});
          return json(503,deny('try_later'));
        }
        return new Response(engine.body,{headers:{...headers,'Content-Type':request.headers.get('X-B6L-Paged')==='1'?'application/json':'application/octet-stream'}});
      }catch(e){
        if(lease)await finishSeparation(env.DB,session.userId,operationId,lease,false).catch(()=>{});
        throw e;
      }
    }
    const sourcePath=(env.STEMS_ASSETS?'/':STUDIO_ASSET_PREFIX)+privateAsset;
    const asset=await selectedAssets(env).fetch(new Request(ACCOUNT_ORIGIN+sourcePath));
    const out=new Headers(browserOnly?browserHeaders:headers);
    const type=browserAssetType??(privateAsset.endsWith('.html')?'text/html; charset=utf-8':privateAsset.endsWith('.css')?'text/css; charset=utf-8':
      (privateAsset.endsWith('.js')||privateAsset.endsWith('.mjs'))?'text/javascript; charset=utf-8':'image/webp');
    out.set('Content-Type',type);
    // These are pinned, immutable tool files, not user data. Allow the local
    // browser's HTTP cache to avoid fetching the model again on every visit.
    if(browserAssetType&&privateAsset.startsWith('assets/')&&asset.ok&&privateAsset!=='assets/local-model.json')out.set('Cache-Control','private, max-age=86400');
    return new Response(asset.body,{status:asset.status,headers:out});
  }catch{return notAvailable();}
}
