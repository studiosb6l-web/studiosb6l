import {ACCOUNT_ORIGIN} from '../auth-origins.mjs';
import {resolveSession} from '../session-guard.mjs';
import {verifiedStudioOwner} from '../stems/admin.mjs';

const prefix='/estudio/drive-export/';
const allowed=new Set(['admin-drive-ui.mjs','admin-drive-export.mjs']);
const base={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
export const ownerDriveTrialReady=env=>env.OWNER_DRIVE_TRIAL_ENABLED==='true'&&env.STOP_SERVICE!=='true'&&env.PREVIEW_ISOLATED!=='true'&&!!env.STUDIO_MEDIA_ASSETS;
export const isOwnerDriveAsset=path=>path.startsWith(prefix);
export async function ownerDriveAsset(req,env){
 const url=new URL(req.url), file=url.pathname.slice(prefix.length),origin=req.headers.get('Origin');
 if(url.origin!==ACCOUNT_ORIGIN||url.search||!allowed.has(file)||req.method!=='GET'||req.headers.has('Authorization')||(origin&&origin!==ACCOUNT_ORIGIN)||!ownerDriveTrialReady(env))return new Response(null,{status:404,headers:base});
 try {
  if(!await verifiedStudioOwner(await resolveSession(req,env),env))return new Response(null,{status:404,headers:base});
  const data=await env.STUDIO_MEDIA_ASSETS.fetch(new Request(ACCOUNT_ORIGIN+'/'+file));
  if(!data.ok)return new Response(null,{status:404,headers:base});
  return new Response(data.body,{headers:{...base,'Content-Type':'text/javascript; charset=utf-8','Cross-Origin-Resource-Policy':'same-origin'}});
 }catch {return new Response(null,{status:404,headers:base});}
}
export function attachOwnerDriveTrial(response,owner,env){
 if(!owner||!response.ok||!ownerDriveTrialReady(env)||typeof HTMLRewriter!=='function')return response;
 return new HTMLRewriter()
  .on('[data-owner-drive-export]',{element(m){
   m.setAttribute('data-b6l-owner-drive-trial','enabled');
   m.after('<script type="module" src="/estudio/drive-export/admin-drive-ui.mjs"></script>',{html:true});
  }})
  .transform(response);
}
