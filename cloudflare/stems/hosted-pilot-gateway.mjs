// Standalone QA entry. Do not mount on the public platform.
// Canonical URLs used by shared handlers are internal Request objects only.
import {createMesaBrevoBinding} from './hosted-pilot-brevo.mjs';
import {MESA_PILOT_ORIGIN,pilotVerificationUrl,createPilotVerificationService} from './hosted-pilot-email.mjs';
import {mesaHostedGate} from './hosted-pilot-gate.mjs';
import {stemsTrialApi,trialPaths,isTrialProcessorReady} from './trial.mjs';
import {stemsTrialPage,stemsTrialPageRoute} from './trial-page.mjs';
import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../auth-origins.mjs';
import {accountRegistration} from '../account-registration.mjs';
import {login} from '../login-worker.mjs';
import {authReadiness,checkAuthRate} from '../auth-readiness.mjs';

const locked={ 'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const missing=()=>new Response('Not found',{status:404,headers:locked});
const json=(data,status=200)=>Response.json(data,{status,headers:locked});
const trialPath='/estudio/stems/teste/?lang=pt';
const scripts=(nonce)=>({'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",...locked});
const nonce=()=>crypto.randomUUID().replaceAll('-','');
const shell=(body,code,n)=>'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Mesa · Ensaio privado</title><style>body{background:#101827;color:#fff;font:17px system-ui;margin:2rem auto;padding:0 1rem;max-width:34rem}label,input,button{display:block;margin:.6rem 0}input,button{font:inherit;padding:.5rem}a{color:#f2ce80}</style><main><h1>Mesa · Ensaio privado</h1>'+body+'</main><script nonce="'+n+'">'+code+'</script>';
function unlockPage(){
 const n=nonce();
 return new Response(shell('<p>Introduz o código privado do ensaio.</p><form id="enter"><label>Código<input id="code" required maxlength="43" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><button>Continuar</button></form><p id="status" role="status"></p>',`
 document.getElementById('enter').onsubmit=async e=>{e.preventDefault();const s=document.getElementById('status'),button=e.submitter;button.disabled=true;s.textContent='A verificar o convite…';try{const r=await fetch('/api/mesa-qa/unlock',{method:'POST',headers:{'Content-Type':'text/plain'},body:document.getElementById('code').value.trim(),credentials:'same-origin',redirect:'error'});if(r.status!==204){s.textContent='Código inválido ou expirado. Confirma que copiaste o código inteiro.';return}if(location.pathname==='/')location.replace('/estudio/stems/teste/?lang=pt');else location.reload()}catch{s.textContent='Não consegui contactar a Mesa. Tenta novamente no Chrome.'}finally{button.disabled=false}};
 `,n),{headers:scripts(n)});
}
function accountPage(){
 const n=nonce();
 return new Response(shell('<p>Registo gratuito, sem cartão. Este ambiente aceita apenas a caixa de ensaio aprovada.</p><form id="account"><label>Nome para criar conta<input id="name" maxlength="120" autocomplete="name"></label><label>Email<input id="email" type="email" required autocomplete="username"></label><label>Palavra-passe<input id="pass" type="password" minlength="12" maxlength="128" required autocomplete="current-password"></label><label><input id="terms" type="checkbox">Aceito participar neste ensaio privado, sem cobrança. A pré-escuta dura até 24 horas e não inclui download.</label><button name="action" value="login">Iniciar sessão</button><button name="action" value="register">Criar conta gratuita</button></form><button id="verify" hidden>Confirmar email</button><p id="status" role="status"></p>',`
 const el=id=>document.getElementById(id),status=el('status');const token=new URLSearchParams(location.hash.slice(1)).get('verify');if(token){history.replaceState(null,'',location.pathname+location.search);el('verify').hidden=false}
 async function call(path,body){const r=await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error'});if(!r.ok)throw Error();return r.json()}
 el('account').onsubmit=async e=>{e.preventDefault();const register=e.submitter?.value==='register',email=el('email').value,password=el('pass').value;
 const b=e.submitter;if(b)b.disabled=true;try{if(register){if(!el('terms').checked||el('name').value.trim().length<2){status.textContent='Preenche o nome e aceita as condições do ensaio.';return}
 await call('register',{email,password,name:el('name').value,role:'visitor',flow:'stems_trial',flow_lang:'pt',acceptTerms:true});status.textContent='Se a caixa for elegível, recebe uma ligação de confirmação.'}
 else {await call('login',{email,password});location.replace('${trialPath}')}}catch{status.textContent='Não foi possível continuar. Confirma os dados ou pede nova confirmação.'}finally{el('pass').value='';if(b)b.disabled=false}};
 el('verify').onclick=async()=>{el('verify').disabled=true;try{const d=await call('verify-email',{token,flow:'stems_trial'});if(d.visitorActive!==true||d.amount!==0)throw Error();el('verify').hidden=true;status.textContent='Email confirmado. Podes iniciar sessão.'}catch{status.textContent='Ligação inválida ou expirada.';el('verify').disabled=false}};
 `,n),{headers:scripts(n)});
}
function projectedRequest(request){
 const external=new URL(request.url);
 const headers=new Headers(request.headers);
 if(request.method==='POST'&&!headers.has('Origin'))return null;
 if(headers.has('Origin')){
  if(headers.get('Origin')!==MESA_PILOT_ORIGIN)return null;
  headers.set('Origin',ACCOUNT_ORIGIN);
 }
 return new Request(new URL(external.pathname+external.search,ACCOUNT_ORIGIN),{method:request.method,headers,
  ...(request.body ? {body:request.body,duplex:'half'} : {}),redirect:'manual'});
}
function isolatedEnvironment(env){
 const brevo=env.MESA_QA_MAIL_PROVIDER==='brevo';
 const effective=brevo?{...env,MESA_QA_SENDER:env.MESA_QA_BREVO_FROM,MESA_QA_EMAIL:createMesaBrevoBinding(env)}:env;
 const service=createPilotVerificationService(effective);
 // The sole provider is a QA binding; do not inherit production vars, email,
 // Stripe, Payhip, admin secrets, or the production DB binding named DB.
 if(!env.MESA_QA_ACCOUNT_DB||!env.MESA_QA_AUTH_LIMIT||!env.MESA_QA_ASSETS||!service)return null;
 const isolated={DB:env.MESA_QA_ACCOUNT_DB,AUTH_RATE_LIMIT:env.MESA_QA_AUTH_LIMIT,STEMS_TRIAL_ASSETS:env.MESA_QA_ASSETS,
  VISITOR_ENABLED:'true',LOGIN_ENABLED:'true',STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_FREE_ADMISSION:'true',
  STEMS_TRIAL_HOSTED_SHORT_PILOT:'true',STEMS_TRIAL_ENGINE:env.MESA_QA_PROCESSOR,STEMS_TRIAL_ENGINE_KEY:env.STEMS_TRIAL_ENGINE_KEY,
  EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'10',EMAIL_DAILY_BUDGET:'3',
  EMAIL_SERVICE:{async fetch(req){
   try{
    const d=await req.json(), u=new URL(d.verificationUrl);
    if(u.origin!==WEBSITE_ORIGIN||u.pathname!=='/conta/'||u.searchParams.get('flow')!=='stems_trial'||!/^#verify=[A-Za-z0-9_-]{43}$/.test(u.hash))return json({},403);
    const verificationUrl=pilotVerificationUrl(u.hash.slice(8),u.searchParams.get('lang'));
    if(!verificationUrl)return json({},403);
    return service.fetch(new Request('https://email.internal/verification',{method:'POST',body:JSON.stringify({...d,verificationUrl})}));
   }catch{return json({},503);}
  }}};
 return isTrialProcessorReady(isolated)?isolated:null;
}
async function app(req,rawEnv){
 const env=isolatedEnvironment(rawEnv),url=new URL(req.url);
 if(!env)return json({error:'Ensaio indisponível'},503);
 const path=url.pathname;
 // Scope the emergency gate to new Mesa rehearsal work, not to login,
 // read-only replays, the public site, or billing.
 if(req.method==='POST'&&rawEnv.MESA_QA_SUSPEND_NEW==='true'&&
    ['/api/auth/register','/api/auth/verify-email','/api/stems/trial/process'].includes(path))
  return json({error:'Novos ensaios temporariamente suspensos'},503);
 const safeQuery=!url.search||/^\?lang=(pt|en)$/.test(url.search)||/^\?(?:tipo=visitor&)?flow=stems_trial&lang=(pt|en)$/.test(url.search);
 if(path==='/'&&req.method==='GET'&&!url.search)return new Response(null,{status:302,headers:{Location:trialPath}});
 if(path==='/conta/'&&req.method==='GET'&&safeQuery)return accountPage();
 let request=projectedRequest(req);
 if(!request||req.headers.has('Authorization'))return missing();
 if(stemsTrialPageRoute.test(path)){
  const page=await stemsTrialPage(request,env);
  if(!page?.ok||path.endsWith('.css'))return page??missing();
  let body=await page.text();
  // Only the isolated account route; links to public tools and sales are hidden/removed below.
  body=body.replaceAll('https://www.studiosb6l.com/conta/','/conta/');
  if(!path.endsWith('.js')){
   body=body.replace(/<nav id="trial-tools"[^>]*>.*?<\/nav>/s,'')
    .replace('<a href="https://www.studiosb6l.com/">STUDIOSB6L</a>','<span>STUDIOSB6L</span>')
    .replace('One track per account. WAV (PCM), up to 5 minutes and 50 MB. No card required to register for the trial.','Private mastering rehearsal: 16 kHz mono PCM WAV, up to 2 seconds. No stem separation.');
  } else {
   body=body.replace(/get\('(raiox|label|tools|subscribe)'\)\.[^;]*;/g,(_m,id)=> "get('"+id+"')?.setAttribute('hidden','');");
  }
  return new Response(body,{status:200,headers:page.headers});
 }
 if(trialPaths.has(path))return stemsTrialApi(request,env);
 if(req.method!=='POST'||url.search)return missing();
 if(path==='/api/auth/register'||path==='/api/auth/verify-email'){
  // Lock the tester before creating an account or reserving any email quota.
  if(path.endsWith('/register')){
   const reader=request.body?.getReader();if(!reader)return json({},400);
   const bytes=new Uint8Array(2048);let size=0,body;
   try{for(;;){const {done,value}=await reader.read();if(done)break;
    if(size+value.length>bytes.length){void reader.cancel().catch(()=>{});return json({},413);}bytes.set(value,size);size+=value.length;
   }body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)));}catch{return json({},400);}finally{reader.releaseLock();}
   request=new Request(request.url,{method:'POST',headers:request.headers,body:bytes.subarray(0,size)});
   if(typeof body?.email!=='string'||body.email.trim().toLowerCase()!==rawEnv.MESA_QA_VERIFIED_RECIPIENT.toLowerCase())return json({},403);
  }
  return accountRegistration(request,env);
 }
 if(path==='/api/auth/login'){
  const limited=await checkAuthRate(request,env);
  if(limited)return json({},limited);
  if(!(await authReadiness(env)).enabled)return json({},503);
  return login(request,{...env,RATE_LIMIT_VERIFIED:'true'});
 }
 return missing();
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.origin!==MESA_PILOT_ORIGIN)return missing();
 try{
  const result=await mesaHostedGate(req,env,app);
  // A fresh device can see only the generic invitation prompt. The email token
  // remains in the URL fragment through the unlock reload, never sent to the gate.
  if(result.status===404&&req.method==='GET'&&['/','/conta/','/estudio/stems/teste/'].includes(url.pathname)&&
     env.MESA_QA_PRIVATE==='true'&&env.STOP_SERVICE!=='true'&&
     /^[a-f0-9]{64}$/.test(env.MESA_QA_INVITE_HASH??'')&&/^[a-f0-9]{64}$/.test(env.MESA_QA_SESSION_KEY??'')&&
     env.MESA_QA_INVITE_HASH!==env.MESA_QA_SESSION_KEY&&Number(env.MESA_QA_EXPIRES_AT)>Date.now()/1000&&
     Number(env.MESA_QA_EXPIRES_AT)<=Date.now()/1000+86400&&typeof env.MESA_QA_LIMIT?.limit==='function'){
   return unlockPage();
  }
  const headers=new Headers(result.headers);
  for(const name of [...headers.keys()])if(name.startsWith('access-control-allow-'))headers.delete(name);
  return new Response(result.body,{status:result.status,headers});
 }catch{return json({error:'Ensaio indisponível'},503);}
}};
