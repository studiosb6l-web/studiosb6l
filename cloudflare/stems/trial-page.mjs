import {ACCOUNT_ORIGIN} from '../auth-origins.mjs';

export const stemsTrialPageRoute=/^\/estudio\/stems\/teste\/(?:trial\.(?:js|css))?$/;
const start='/estudio/stems/teste/';
const headers={
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
};
const types={'trial.html':'text/html; charset=utf-8','trial.js':'text/javascript; charset=utf-8','trial.css':'text/css; charset=utf-8'};
const unavailable=()=>new Response('Not available',{status:404,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});
export async function stemsTrialPage(request,env){
  const u=new URL(request.url);
  if(!stemsTrialPageRoute.test(u.pathname))return null;
  if(u.origin!==ACCOUNT_ORIGIN||request.method!=='GET'||request.headers.has('Authorization')||
    (u.search&&(u.pathname!==start||!/^\?lang=(pt|en)$/.test(u.search)))||
    env.STEMS_TRIAL_ENABLED!=='true'||env.STOP_SERVICE==='true')return unavailable();
  const file=u.pathname.slice(start.length)||'trial.html';
  const assets=env.STEMS_TRIAL_ASSETS??env.STEMS_ASSETS??env.STUDIO_MEDIA_ASSETS;
  const prefix=env.STEMS_TRIAL_ASSETS||env.STEMS_ASSETS?'':'/__stems_package';
  if(typeof assets?.fetch!=='function')return unavailable();
  try{
    const asset=await assets.fetch(new Request(ACCOUNT_ORIGIN+prefix+'/'+file,{redirect:'manual'}));
    if(!asset.ok)return unavailable();
    return new Response(asset.body,{status:200,headers:{...headers,'Content-Type':types[file]}});
  }catch{return unavailable();}
}
