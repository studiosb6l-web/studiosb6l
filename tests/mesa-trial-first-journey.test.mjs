import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {randomBytes} from 'node:crypto';
import router from '../cloudflare/artists-api-entry.mjs';
import {ACCOUNT_ORIGIN,WEBSITE_ORIGIN} from '../cloudflare/auth-origins.mjs';

function database(){
 const sql=new DatabaseSync(':memory:');
 for(const p of ['001_sessions.sql','002_accounts.sql','003_account_onboarding.sql','004_account_email_verifications.sql','005_registration_email_budget.sql','006_payhip_admission.sql','013_visitor_accounts.sql','029_stems_trial.sql'])
   sql.exec(readFileSync(new URL('../cloudflare/migrations/'+p,import.meta.url),'utf8'));
 const DB={prepare(q){return{bind(...a){return{first:async()=>sql.prepare(q).get(...a),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...a).changes)}})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {DB,sql};
}
function sample(){
 const frames=16000,b=Buffer.alloc(44+frames*2);
 b.write('RIFF',0);b.writeUInt32LE(36+frames*2,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);
 b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*2,40);
 for(let i=0;i<frames;i++)b.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*330*i/16000)),44+i*2);
 return b;
}
async function engine(){
 const reserver=createServer();
 await new Promise((ok,no)=>{reserver.on('error',no);reserver.listen(0,'127.0.0.1',ok)});
 const {port}=reserver.address();await new Promise(r=>reserver.close(r));
 const processorStatuses=[];
 const key=randomBytes(24).toString('hex'), origin='http://127.0.0.1:'+port;
 const child=spawn('python3',['cloudflare/stems/local-trial-master-engine.py'],{env:{...process.env,STEMS_TRIAL_ENGINE_KEY:key,STEMS_TRIAL_ENGINE_PORT:String(port)},stdio:'ignore'});
 try{
  for(let i=0;i<40;i++){try{await fetch(origin,{signal:AbortSignal.timeout(200)});return {child,key,processorStatuses,binding:{fetch:async r=>{const response=await fetch(origin+new URL(r.url).pathname,{method:r.method,headers:r.headers,...(r.body?{body:r.body,duplex:'half'}:{})});processorStatuses.push(response.status);return response;}}};}catch{await new Promise(r=>setTimeout(r,50));}}
  throw Error('Private pilot processor did not start');
 }catch(e){child.kill();throw e;}
}
function request(path,{origin=ACCOUNT_ORIGIN,body,cookie}={}){
 const post=body!==undefined,isAudio=Buffer.isBuffer(body);
 return new Request(ACCOUNT_ORIGIN+path,{method:post?'POST':'GET',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',...(post?{'Content-Type':isAudio?'audio/wav':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},...(post?{body:isAudio?body:JSON.stringify(body)}:{})});
}
test('new Visitor, captured email in a separate context, real master preview and blocked delivery', {timeout:30000}, async()=>{
 const {sql,DB}=database(),privateProcessor=await engine(),emails=[];
 const env={DB,VISITOR_ENABLED:'true',LOGIN_ENABLED:'true',RATE_LIMIT_VERIFIED:'true',
  EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'300',EMAIL_DAILY_BUDGET:'20',
  EMAIL_SERVICE:{fetch:async r=>{emails.push(await r.json());return new Response(null,{status:202});}},
  AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
  STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_FREE_ADMISSION:'false',STEMS_TRIAL_PUBLIC_ENABLED:'true',
  STEMS_TRIAL_ENGINE_KEY:privateProcessor.key,STEMS_TRIAL_ENGINE:privateProcessor.binding,
  REGISTRATION_ENABLED:'true',ADMISSION_REFERENCE_SECRET:'fixture-secret-32-characters-long-value',
  PAYHIP_ACTIVATION_VERIFIED:'true',PAYHIP_WEBHOOK_API_KEY:'fixture-never-real-32-character-api-key',
  PAYHIP_ADMISSION_PRODUCT_KEY:'fixture',PAYHIP_ADMISSION_CHECKOUT_URL:'https://payhip.com/b/fixture',
  STEMS_TRIAL_CHECKOUT_MODE:'sandbox',
  STEMS_TRIAL_ASSETS:{fetch:async r=>{
    const a=new URL(r.url).pathname.slice(1);
    if(!['trial.html','trial.js','trial.css'].includes(a))return new Response(null,{status:404});
    return new Response(readFileSync(new URL('../cloudflare/stems/client/'+a,import.meta.url)));
  }}};
 const invoke=r=>router.fetch(r,env);
 try{
  const path='/api/stems/trial/';
  const home=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(home,/id="b6l-mesa-trial-action" href="\/conta\/\?tipo=visitor&amp;flow=stems_trial&amp;lang=pt#registration-panel"/);
  const availability=await invoke(request(path+'availability',{origin:WEBSITE_ORIGIN}));
  assert.deepEqual(await availability.json(),{available:true});
  const authStatus=await(await invoke(request('/api/auth/status',{origin:WEBSITE_ORIGIN}))).json();
  assert.equal(authStatus.trialFreeAdmission,false);assert.equal(authStatus.registrationEnabled,true);
  const person={email:'mesa-pilot@invalid.example',password:'isolated simulated user password 8491'};
  const previous=await invoke(request('/api/auth/resume-admission',{body:person,origin:WEBSITE_ORIGIN}));
  assert.equal(previous.status,401);assert.doesNotMatch(await previous.text(),/checkoutUrl|payhip|stripe/i);
  const r=await invoke(request('/api/auth/register',{body:{...person,name:'Mesa Pilot',role:'visitor',flow:'stems_trial',flow_lang:'pt',acceptTerms:true},origin:WEBSITE_ORIGIN}));
  assert.equal(r.status,202);assert.doesNotMatch(await r.text(),/checkoutUrl|payhip|stripe/i);
  assert.equal(emails.length,1);
  assert.equal((await invoke(request('/api/auth/login',{body:person}))).status,401);
  const u=new URL(emails[0].verificationUrl);
  assert.equal(u.searchParams.get('flow'),'stems_trial');
  const token=new URLSearchParams(u.hash.slice(1)).get('verify');assert.ok(token);
  const verified=await invoke(request('/api/auth/verify-email',{body:{token,flow:'stems_trial'},origin:u.origin}));
  assert.equal(verified.status,200);const v=await verified.json();
  assert.equal(v.flow,'stems_trial');assert.equal(v.amount,0);assert.equal(v.checkoutUrl,undefined);
  assert.equal((await invoke(request('/api/auth/verify-email',{body:{token,flow:'stems_trial'},origin:u.origin}))).status,400);
  const signed=await invoke(request('/api/auth/login',{body:person}));
  assert.equal(signed.status,200);const cookie=signed.headers.get('Set-Cookie').split(';')[0];
  const accountPage=await invoke(request('/conta/?flow=stems_trial&lang=pt',{cookie}));
  assert.ok((await accountPage.text()).includes("location.replace('/estudio/stems/teste/?lang=pt')"));
  const mesa=await invoke(request('/estudio/stems/teste/?lang=pt',{cookie}));
  assert.equal(mesa.status,200);assert.match(await mesa.text(),/id="trial-audio"/);
  const api=(endpoint,opts={})=>invoke(request(path+endpoint,{cookie,...opts}));
  let status=await(await api('status')).json();
  assert.equal(status.trial_credits,1);assert.equal(status.plan_tier,'free');assert.equal(status.subscription_status,'inactive');
  const audio=sample();
  const result=await api('process',{body:audio});assert.equal(result.status,200,'Trial API '+(await result.clone().text())+'; processor HTTP status: '+(privateProcessor.processorStatuses.at(-1)??'no response'));
  const first=await api('preview');assert.equal(first.status,200);
  const played=Buffer.from(await first.arrayBuffer());assert.notDeepEqual(played,audio);
  assert.equal(played.toString('ascii',0,4),'RIFF');assert.equal(played.readUInt32LE(24),16000);
  status=await(await api('status')).json();assert.equal(status.trial_credits,0);assert.equal(status.preview_available,true);
  assert.equal(status.purchase.amount,null);assert.equal(status.purchase.sandbox,false);assert.equal(status.purchase.enabled,false);
  const replay=await api('preview');assert.deepEqual(Buffer.from(await replay.arrayBuffer()),played);
  assert.equal((await api('process',{body:audio})).status,409);
  assert.equal((await api('preview',{cookie:null})).status,401);
  assert.equal((await api('export')).status,404);
  assert.equal(sql.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,null);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payhip_admission_payments').get().n,0);
 }finally{privateProcessor.child.kill();sql.close();}
});

test('mobile browser: homepage, separate verification, real playback, refresh, and locked download',
 {skip:!process.env.MESA_TRIAL_CHROMIUM,timeout:60000},async()=>{
 const {createRequire}=await import('node:module');
 const {chromium}=createRequire(import.meta.url)('playwright');
 const {sql,DB}=database(),privateProcessor=await engine(),emails=[];
 const env={DB,VISITOR_ENABLED:'true',LOGIN_ENABLED:'true',RATE_LIMIT_VERIFIED:'true',
  EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'300',EMAIL_DAILY_BUDGET:'20',
  EMAIL_SERVICE:{fetch:async r=>{emails.push(await r.json());return new Response(null,{status:202});}},
  AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
  STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_FREE_ADMISSION:'false',STEMS_TRIAL_PUBLIC_ENABLED:'true',
  STEMS_TRIAL_ENGINE_KEY:privateProcessor.key,STEMS_TRIAL_ENGINE:privateProcessor.binding,
  REGISTRATION_ENABLED:'true',ADMISSION_REFERENCE_SECRET:'fixture-secret-32-characters-long-value',
  PAYHIP_ACTIVATION_VERIFIED:'true',PAYHIP_WEBHOOK_API_KEY:'fixture-never-real-32-character-api-key',
  PAYHIP_ADMISSION_PRODUCT_KEY:'fixture',PAYHIP_ADMISSION_CHECKOUT_URL:'https://payhip.com/b/fixture',
  STEMS_TRIAL_CHECKOUT_MODE:'sandbox',
  STEMS_TRIAL_ASSETS:{fetch:async r=>{
    const a=new URL(r.url).pathname.slice(1);
    if(!['trial.html','trial.js','trial.css'].includes(a))return new Response(null,{status:404});
    return new Response(readFileSync(new URL('../cloudflare/stems/client/'+a,import.meta.url)));
  }}};
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.MESA_TRIAL_CHROMIUM,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const mobile={viewport:{width:393,height:873},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true};
  const contextA=await browser.newContext(mobile),contextB=await browser.newContext(mobile);
  for(const ctx of [contextA,contextB]) await ctx.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===WEBSITE_ORIGIN){
    const files={'/':'index.html','/conta/':'conta/index.html','/assets/account-onboarding.js':'assets/account-onboarding.js',
      '/assets/mesa-trial-home.mjs':'assets/mesa-trial-home.mjs','/assets/mesa-trial-home.css':'assets/mesa-trial-home.css'};
    const f=files[u.pathname];if(!f)return route.abort();
    const type=f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8';
    return route.fulfill({status:200,contentType:type,body:readFileSync(f)});
   }
   if(u.origin!==ACCOUNT_ORIGIN)return route.abort();
   const h=new Headers(await req.allHeaders());h.set('CF-Connecting-IP','192.0.2.1');h.delete('content-length');
   const res=await router.fetch(new Request(u,{method:req.method(),headers:h,...(req.postDataBuffer()?{body:req.postDataBuffer()}:{})}),env);
   return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
  });
  const a=await contextA.newPage(), b=await contextB.newPage();
  a.setDefaultTimeout(9000);b.setDefaultTimeout(9000);
  await a.goto(WEBSITE_ORIGIN+'/?lang=pt',{waitUntil:'domcontentloaded'});
  await a.locator('#b6l-mesa-trial-nav').waitFor({state:'visible'});
  const top=await a.locator('#b6l-mesa-trial-action').boundingBox();assert.ok(top&&top.y+top.height<=873);
  await a.locator('#b6l-mesa-trial-action').click();
  assert.match(a.url(),/tipo=visitor&flow=stems_trial&lang=pt/);
  await a.locator('#trial-name').waitFor({state:'visible'});
  assert.doesNotMatch(await a.locator('body').innerText(),/2[.,]99|Payhip/);
  const direct=await contextA.newPage();
  await direct.goto(WEBSITE_ORIGIN+'/conta/',{waitUntil:'domcontentloaded'});
  await direct.locator('#register-role').waitFor({state:'visible'});
  assert.equal(await direct.locator('#trial-name').isVisible(),false);
  await direct.close();
  const credentials={email:'mesa-browser@invalid.example',password:'isolated simulated user password 8691'};
  await a.locator('#trial-name').fill('Mesa Browser');
  await a.locator('#register-email').fill(credentials.email);
  await a.locator('#register-password').fill(credentials.password);
  await a.locator('#register-password-confirmation').fill(credentials.password);
  await a.locator('#register-consent').check();
  await Promise.all([a.waitForResponse(r=>r.url().endsWith('/api/auth/register')&&r.status()===202),a.locator('#registration-form button[type=submit]').click()]);
  assert.equal(emails.length,1);
  assert.deepEqual(await contextB.cookies(),[]);
  await b.goto(emails[0].verificationUrl,{waitUntil:'domcontentloaded'});
  await Promise.all([b.waitForURL(/workers\.dev\/conta\/\?flow=stems_trial&lang=pt/),b.locator('#verify-email').click()]);
  await b.locator('#email').fill(credentials.email);
  await b.locator('#password').fill(credentials.password);
  await Promise.all([b.waitForURL(/\/estudio\/stems\/teste\/\?lang=pt/),b.locator('#login button[type=submit]').click()]);
  await b.waitForFunction(()=>document.querySelector('#trial-banner')?.textContent.includes('1 teste completo'));
  await b.locator('#trial-file').setInputFiles({name:'ensaio.wav',mimeType:'audio/wav',buffer:sample()});
  await b.locator('#trial-run').click();
  await b.locator('#trial-preview').waitFor({state:'visible'});
  await b.locator('#trial-audio').evaluate(el=>el.play());
  await b.waitForFunction(()=>document.querySelector('#trial-audio')?.currentTime>0.1);
  await b.reload({waitUntil:'domcontentloaded'});
  await b.locator('#trial-preview').waitFor({state:'visible'});
  assert.match(await b.locator('#trial-banner').textContent(),/Teste gratuito concluído/);
  await b.locator('#trial-audio').evaluate(el=>el.play());
  await b.waitForFunction(()=>document.querySelector('#trial-audio')?.currentTime>0.1);
  await b.locator('.trial-lock').first().click();
  await b.locator('#trial-modal').waitFor({state:'visible'});
  assert.match(await b.locator('#trial-modal-title').textContent(),/Desbloqueia a versão final de acordo com o teu plano/);
  assert.equal(await b.locator('#trial-purchase').count(),0);
  assert.match(await b.locator('#trial-plan-note').textContent(),/PRO Business/);
  assert.match(await b.locator('#trial-subscribe').getAttribute('href'),/guias-estudio\/planos/);
  assert.doesNotMatch(await b.locator('#trial-modal').innerText(),/2[.,]99|Payhip/);
  assert.equal(sql.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,null);
 }finally{await browser?.close();privateProcessor.child.kill();sql.close();}
});
