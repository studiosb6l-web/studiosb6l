import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {stemsTrialPage} from '../cloudflare/stems/trial-page.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';

const root=new URL('../cloudflare/stems/client/',import.meta.url);
const script=readFileSync(new URL('trial.js',root),'utf8');
const markup=readFileSync(new URL('trial.html',root),'utf8');
const now=()=>new Promise(resolve=>setImmediate(resolve));
const entry='/estudio/stems/teste/';
const api='/api/stems/trial/';
const free={enabled:true,available:true,preview_available:false,trial_credits:1,plan_tier:'free',subscription_status:'inactive',limits:{bytes:50000000,seconds:300},purchase:{amount:null,currency:'EUR',enabled:false,sandbox:true}};
class Element{
  attributes=new Map();
  listeners=new Map();
  files=[];
  hidden=false;
  open=false;
  addEventListener(name,fn){this.listeners.set(name,fn);}
  setAttribute(name,value){this.attributes.set(name,value);}
  getAttribute(name){return this.attributes.get(name);}
  hasAttribute(name){return this.attributes.has(name);}
  removeAttribute(name){this.attributes.delete(name);}
  pause(){}
  load(){}
  showModal(){this.open=true;}
  trigger(event){return this.listeners.get(event)?.({preventDefault(){}});}
}
function mount(initial,payload=()=>({ok:true,status:200})){
 const elements=new Map(),locks=[new Element(),new Element()],calls=[];
 let response=initial;
 const document={documentElement:{},getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},querySelectorAll(list){return list==='.trial-lock'?locks:[];}};
 const fetch=async (path,options)=>{
  calls.push([path,options]);
  if(path===api+'status')return {ok:!response.status,status:response.status??200,json:async()=>response};
  if(path===api+'process'){const result=payload(options);if(result.ok)response={...free,available:false,trial_credits:0,preview_available:true};return result;}
  throw Error('unexpected network request '+path);
 };
 const window=new Element();
 runInNewContext(script,{URLSearchParams,Intl,document,window,location:{search:'?lang=pt'},fetch});
 return {calls,el:id=>document.getElementById('trial-'+id),locks,window,setResponse:r=>response=r};
}
test('trial HTML never loads paid processing or download clients',()=>{
 assert.match(markup,/src="\.\/trial\.js"/);
 assert.doesNotMatch(markup,/local-mode|local-separation|export-init|download=|<audio[^>]+src=/);
 assert.match(markup,/controlslist="nodownload/);
});
test('trial page is off by default and isolated from private delivery browser assets',async()=>{
 const requests=[];
 const env={STUDIO_MEDIA_ASSETS:{fetch:async r=>{requests.push(r.url);return new Response(markup);}}};
 const req=(path,init)=>new Request(ACCOUNT_ORIGIN+path,init);
 assert.equal((await stemsTrialPage(req(entry),env)).status,404);
 assert.equal(requests.length,0);
 env.STEMS_TRIAL_ENABLED='true';
 for(const [path,type] of [[entry+'?lang=pt','text/html'],[entry+'trial.js','text/javascript'],[entry+'trial.css','text/css']]){
   const res=await stemsTrialPage(req(path),env);
   assert.equal(res.status,200);
   assert.match(res.headers.get('Content-Type'),new RegExp(type));
   assert.match(res.headers.get('Cache-Control'),/no-store/);
 }
 assert.deepEqual(requests.map(url=>new URL(url).pathname),['/__stems_package/trial.html','/__stems_package/trial.js','/__stems_package/trial.css']);
 assert.equal(await stemsTrialPage(req(entry+'delivery.js'),env),null);
 assert.equal((await stemsTrialPage(req(entry+'?lang=pt&other=x'),env)).status,404);
 assert.equal((await stemsTrialPage(req(entry,{method:'POST'}),env)).status,404);
});
test('signed out offers a no-card Visitor entry; unavailable backend never sends audio',async()=>{
 const v=mount({status:401});
 await now();
 assert.equal(v.el('auth').hidden,false);
 assert.match(v.el('register').href,/tipo=visitor&flow=stems_trial&lang=pt/);
 const n=mount({...free,enabled:false,available:false});
 await now();
 n.el('file').files=[{size:1024,name:'sample.wav'}];
 await n.el('form').trigger('submit');
 assert.equal(n.el('run').disabled,true);
 assert.equal(n.el('preview').hidden,true);
 assert.deepEqual(n.calls.map(x=>x[0]),[api+'status']);
});
test('a successful process consumes display credit and offers repeat server preview only',async()=>{
 const v=mount(free);await now();
 assert.match(v.el('banner').textContent,/Modo Teste Gratuito Ativo/);
 const sound={size:1024,name:'sample.wav'};v.el('file').files=[sound];
 await v.el('form').trigger('submit');
 const upload=v.calls.find(x=>x[0]===api+'process');
 assert.equal(upload[1].body,sound);
 assert.equal(upload[1].headers['Content-Type'],'audio/wav');
 assert.equal(upload[1].credentials,'same-origin');
 assert.match(v.el('banner').textContent,/Teste gratuito concluído/);
 assert.equal(v.el('preview').hidden,false);
 assert.equal(v.el('audio').getAttribute('src'),api+'preview');
 await v.el('form').trigger('submit');
 assert.equal(v.calls.filter(x=>x[0]===api+'process').length,1);
 assert.equal(v.el('modal').open,true);
 assert.equal(v.el('modal-title').textContent,'O teu som está pronto. Desbloqueia a versão final de acordo com o teu plano.');
 assert.match(v.el('subscribe').href,/guias-estudio\/planos/);
 assert.doesNotMatch(markup,/trial-purchase|4,99/);
 const returning=mount({...free,available:false,trial_credits:0,preview_available:true});await now();
 assert.equal(returning.el('audio').getAttribute('src'),api+'preview');
});
test('rejected input and retryable server failure do not make a preview or hide remaining credit',async()=>{
 const v=mount(free,()=>({ok:false,status:503}));await now();
 v.el('file').files=[{size:50000001,name:'too-large.wav'}];
 await v.el('form').trigger('submit');
 assert.equal(v.calls.filter(x=>x[0]===api+'process').length,0);
 v.el('file').files=[{size:1024,name:'retry.wav'}];
 await v.el('form').trigger('submit');
 assert.equal(v.calls.filter(x=>x[0]===api+'process').length,1);
 assert.equal(v.el('preview').hidden,true);
 assert.match(v.el('banner').textContent,/Modo Teste Gratuito Ativo/);
});

const accountScript=readFileSync(new URL('../assets/account-onboarding.js',import.meta.url),'utf8');
test('the trial signup submits Name with a free Visitor role and no delivery or payment',async()=>{
 const elems=new Map(),apiCalls=[],button=new Element();
 const el=id=>{if(!elems.has(id)){const value=new Element();value.setCustomValidity=()=>{};value.reportValidity=()=>true;value.querySelector=()=>button;value.value='';value.options=[];elems.set(id,value);}return elems.get(id);};
 const visitor=new Element();visitor.value='visitor';el('register-role').options=[visitor];
 el('trial-name').value='  Benvindo Teste  ';el('register-email').value='trial@example.com';
 el('register-password').value='a-long-test-password';el('register-password-confirmation').value='a-long-test-password';el('register-consent').checked=true;
 const win=new Element();
 runInNewContext(accountScript,{document:{documentElement:{lang:'pt',dataset:{}},getElementById:el},window:win,location:{search:'?tipo=visitor&flow=stems_trial&lang=pt',hash:'',pathname:'/conta/'},MutationObserver:class{observe(){}},URLSearchParams,fetch:async(url,request)=>{
   apiCalls.push([url,request]);return {ok:true,status:200,json:async()=>({success:true,visitorRegistrationEnabled:true})};
 }});
 await now();
 await el('registration-form').trigger('submit');
 const registered=apiCalls.find(([url])=>url.endsWith('/api/auth/register'));
 assert.deepEqual(JSON.parse(registered[1].body),{email:'trial@example.com',password:'a-long-test-password',role:'visitor',acceptTerms:true,flow:'stems_trial',name:'Benvindo Teste',flow_lang:'pt'});
 assert.equal(el('trial-name').required,true);
 assert.equal(el('resume-admission').hidden,true);
 assert.equal(apiCalls.filter(([url])=>url.includes('admission')).length,0);
});
test('account portal adds a fixed return only when the trial and locale are enabled',async()=>{
 const reg={RUNTIME_READY:true,STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_RETURN:'pt'};
 const yes=accountPortal(reg),body=await yes.text();
 assert.match(body,/location\.replace\('\/estudio\/stems\/teste\/\?lang=pt'\)/);
 const script=body.match(/<script nonce="([^"]+)">[^<]*location\.replace[^<]*<\/script>/);
 assert.ok(script);
 assert.ok(yes.headers.get('Content-Security-Policy').includes("'nonce-"+script[1]+"'"));
 for(const config of [{...reg,STEMS_TRIAL_ENABLED:'false'},{...reg,STEMS_TRIAL_RETURN:'https://example.com'},{...reg,RUNTIME_READY:false}]){
   assert.doesNotMatch(await accountPortal(config).text(),/location\.replace\('\/estudio\/stems\/teste/);
 }
});

const accountHtml=readFileSync(new URL('../conta/index.html',import.meta.url),'utf8');
test('admission-fee content is not visible until legacy policy, including incoming verification page',()=>{
 assert.match(accountHtml,/html:not\(\[data-admission-mode=legacy\]\) \.legacy-admission\{display:none!important\}/);
 for(const id of ['registration-general-intro','admission-dialog','resume-admission','resume-help','resume-result','admission-checkout','after-checkout']){
  assert.match(accountHtml.match(new RegExp('<[^>]+id="'+id+'"[^>]*>'))?.[0]??'',/legacy-admission/);
 }
 assert.match(accountHtml,/<button id="verify-email" type="button" disabled>/);
});
function pilotAccount({allow=true,search='',token='',verify}={}){
 const elems=new Map(),apiCalls=[],button=new Element(),redirects=[];
 const el=id=>{if(!elems.has(id)){const value=new Element();value.setCustomValidity=()=>{};value.reportValidity=()=>true;value.querySelector=()=>button;value.value='';value.options=[];elems.set(id,value);}return elems.get(id);};
 const visitor=new Element();visitor.value='visitor';el('register-role').options=[visitor];
 el('register-role').value='artist';el('trial-name').value='Pilot Name';el('register-email').value='trial@example.com';
 el('register-password').value='a-long-test-password';el('register-password-confirmation').value='a-long-test-password';el('register-consent').checked=true;
 const win=new Element(),doc={documentElement:{lang:'pt',dataset:{}},getElementById:el};
 const location={search,hash:token?'#verify='+token:'',pathname:'/conta/',replace:url=>redirects.push(url)};
 runInNewContext(accountScript,{document:doc,window:win,location,history:{replaceState(){}},MutationObserver:class{observe(){}},URLSearchParams,URL,fetch:async(url,request)=>{
   apiCalls.push([url,request]);return {ok:true,status:200,json:async()=>url.endsWith('verify-email')?verify:({success:true,visitorRegistrationEnabled:true,registrationEnabled:!allow,trialFreeAdmission:allow})};
 }});
 return {doc,el,apiCalls,redirects};
}
test('direct account signup in the pilot is name, email and password without admission checkout',async()=>{
 const v=pilotAccount();await now();
 assert.equal(v.doc.documentElement.dataset.admissionMode,'free');
 assert.equal(v.el('registration-panel').hidden,false);
 assert.equal(v.el('resume-help').hidden,true);
 assert.equal(v.el('register-role').hidden,true);
 await v.el('registration-form').trigger('submit');
 const registered=v.apiCalls.find(([url])=>url.endsWith('/api/auth/register'));
 assert.deepEqual(JSON.parse(registered[1].body),{email:'trial@example.com',password:'a-long-test-password',role:'visitor',acceptTerms:true,flow:'stems_trial',name:'Pilot Name',flow_lang:'pt'});
 assert.equal(v.el('admission-dialog').open,false);
});
test('false flag keeps ordinary professional admission flow without auto-submission',async()=>{
 const v=pilotAccount({allow:false});await now();
 assert.equal(v.doc.documentElement.dataset.admissionMode,'legacy');
 assert.equal(v.el('registration-general-intro').hidden,false);
 await v.el('registration-form').trigger('submit');
 assert.equal(v.el('admission-dialog').open,true);
 assert.equal(v.apiCalls.filter(([url])=>url.endsWith('/api/auth/register')).length,0);
});
test('pilot verification can return to Mesa but never renders fee checkout',async()=>{
 const token='x'.repeat(43),good=pilotAccount({token,verify:{success:true,visitorActive:true,amount:0,flow:'stems_trial'}});
 await now();await good.el('verify-email').listeners.get('click')({target:good.el('verify-email')});
 assert.equal(good.redirects[0],ACCOUNT_ORIGIN+'/conta/?flow=stems_trial&lang=pt');
 assert.equal(good.el('admission-checkout').hidden,true);
 const stale=pilotAccount({token,verify:{success:true,amount:299,currency:'eur',checkoutUrl:'https://payhip.com/b/test'}});
 // Initial markup hides the payment action; verify that an unexpected paid reply cannot reveal it.
 stale.el('admission-checkout').hidden=true;
 await now();await stale.el('verify-email').listeners.get('click')({target:stale.el('verify-email')});
 assert.equal(stale.el('admission-checkout').hidden,true);
 assert.equal(stale.redirects.length,0);
});
test('Worker account portal omits legacy fee CTA only when free pilot is enabled',async()=>{
 const ready={RUNTIME_READY:true,VISITOR_READY:true,REGISTRATION_READY:true,STEMS_TRIAL_ENABLED:'true'};
 const free=await accountPortal({...ready,STEMS_TRIAL_FREE_ADMISSION:'true'}).text();
 assert.doesNotMatch(free,/2,99/);
 assert.match(free,/Criar conta gratuita · sem cartão/);
 const legacy=await accountPortal({...ready,STEMS_TRIAL_FREE_ADMISSION:'false'}).text();
 assert.match(legacy,/2,99/);
});
