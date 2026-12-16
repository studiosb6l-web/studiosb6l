import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';
import {mesaLocalTrial} from '../cloudflare/stems/local-trial/routes.mjs';

const path='/estudio/stems/teste/';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const sourceHash=s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'";
const TestEnv={
 STEMS_LOCAL_TRIAL_ENABLED:'true',LOGIN_ENABLED:'true',VISITOR_ENABLED:'true',
 AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
 DB:{prepare:()=>({bind:()=>({first:async()=>({user_id:'fixture',role:'visitor',verified:1,disabled:0,expires_at:Date.now()+10000})})})},
 STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('<main>Mesa autenticada</main>')}
};
const url=(suffix='')=>ACCOUNT_ORIGIN+path+suffix;
test('public Mesa gate is styled without weakening CSP and retains account choices',async()=>{
 const response=await mesaLocalTrial(new Request(url()),TestEnv);
 assert.equal(response.status,401);
 const html=await response.text(),csp=response.headers.get('Content-Security-Policy');
 assert.match(html,/Experimentar a Mesa grátis/);
 assert.match(html,/href="\/conta\/\?flow=mesa-trial"/);
 assert.match(html,/tipo=visitor&amp;flow=mesa-trial#registration-panel/);
 for(const tag of ['style','script']){
  const content=html.match(new RegExp('<'+tag+'>(.*?)</'+tag+'>','s'))[1];
  assert.ok(csp.includes(tag+'-src '+sourceHash(content)));
 }
});
test('first hop with an existing Strict-cookie VISITOR session opens the same test automatically',async()=>{
 const html=await(await mesaLocalTrial(new Request(url()),TestEnv)).text();
 const script=html.match(/<script>(.*?)<\/script>/s)[1];
 for(const role of ['visitor','artist',null]){
  const navigation=[];
  await vm.runInNewContext(script,{location:{replace:x=>navigation.push(x)},fetch:async(p,o)=>{
   assert.equal(p,'/api/auth/session');assert.equal(o.credentials,'same-origin');
   return role?Response.json({success:true,user:{role}}):new Response(null,{status:401});
  }});
  assert.deepEqual(navigation,role==='visitor'?[path+'?retomar=1']:[]);
 }
 const anonymous=await mesaLocalTrial(new Request(url('?retomar=1')),TestEnv);
 assert.equal(anonymous.status,401);
 assert.doesNotMatch(await anonymous.text(),/<script>/);
 const verified=await mesaLocalTrial(new Request(url('?retomar=1'),{headers:{Cookie:'__Host-b6l_session='+'a'.repeat(43)}}),TestEnv);
 assert.equal(verified.status,200);
 assert.match(await verified.text(),/Mesa autenticada/);
 assert.equal((await mesaLocalTrial(new Request(url('?retomar=other')),TestEnv)).status,404);
});
test('portal returns only a confirmed VISITOR in the Mesa flow, for existing sessions and login',async()=>{
 const response=accountPortal(), html=await response.text();
 const script=html.match(/<script>(.*?)<\/script>/s)[1];
 assert.ok(response.headers.get('Content-Security-Policy').includes(sourceHash(script)));
 for(const [search,role,existing,shouldReturn] of [
  ['?flow=mesa-trial','visitor',true,true],['?flow=mesa-trial','visitor',false,true],
  ['?flow=mesa-trial','artist',false,false],['?flow=mesa-trial',null,false,false],
  ['','visitor',true,false],['?flow=normal','visitor',false,false]
 ]){
  const nodes=new Map(),navigation=[];
  function node(id){
   if(!nodes.has(id))nodes.set(id,{value:'fixture',handlers:{},addEventListener(e,fn){this.handlers[e]=fn;},querySelector(){return node('submit');}});
   return nodes.get(id);
  }
  vm.runInNewContext(script,{document:{body:{dataset:{}},getElementById:node},URLSearchParams,location:{search,replace:x=>navigation.push(x)},
   fetch:async p=>role&&(existing||p==='/api/auth/login')?Response.json({success:true,user:{id:'fixture',role}}):new Response(null,{status:401})});
  await flush();
  if(!existing)await node('login').handlers.submit({preventDefault(){},target:node('login')});
  assert.deepEqual(navigation,shouldReturn?[path]:[]);
 }
});

test('real registration and login handlers retain the Mesa destination with a fixture mailbox',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {readFileSync}=await import('node:fs');
 const {accountRegistration}=await import('../cloudflare/account-registration.mjs');
 const {login}=await import('../cloudflare/login-worker.mjs');
 const {WEBSITE_ORIGIN}=await import('../cloudflare/auth-origins.mjs');
 const sql=new DatabaseSync(':memory:');
 try{
  for(const name of ['001_sessions.sql','002_accounts.sql','003_account_onboarding.sql','004_account_email_verifications.sql','005_registration_email_budget.sql','006_payhip_admission.sql','013_visitor_accounts.sql']){
   sql.exec(readFileSync(new URL('../cloudflare/migrations/'+name,import.meta.url),'utf8'));
  }
  const DB={prepare(q){return{bind(...params){return{first:async()=>sql.prepare(q).get(...params),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...params).changes)}})}}}},async batch(stmts){sql.exec('BEGIN');try{const results=[];for(const stmt of stmts)results.push(await stmt.run());sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}};
  const emails=[];
  const env={...TestEnv,DB,RATE_LIMIT_VERIFIED:'true',EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'300',EMAIL_DAILY_BUDGET:'20',EMAIL_SERVICE:{fetch:async r=>{emails.push(await r.json());return new Response(null,{status:202});}}};
  function post(endpoint,data,origin=WEBSITE_ORIGIN){
   return new Request(ACCOUNT_ORIGIN+'/api/auth/'+endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(data)});
  }
  const credentials={email:'mesa-test@invalid.example',password:'An isolated test password 42'};
  assert.equal((await accountRegistration(post('register',{...credentials,role:'visitor',acceptTerms:true,continuation:'mesa-trial'}),env)).status,202);
  assert.equal(emails.length,1);
  const target=new URL(emails[0].verificationUrl);
  assert.equal(target.origin,WEBSITE_ORIGIN);
  assert.equal(target.pathname,'/conta/');
  assert.equal(target.search,'?tipo=visitor&flow=mesa-trial');
  assert.equal((await login(post('login',credentials,ACCOUNT_ORIGIN),env)).status,401);
  const verified=await accountRegistration(post('verify-email',{token:target.hash.slice('#verify='.length)}),env);
  assert.equal(verified.status,200);
  assert.equal((await verified.json()).visitorActive,true);
  const loggedIn=await login(post('login',credentials,ACCOUNT_ORIGIN),env);
  assert.equal(loggedIn.status,200);
  assert.equal((await loggedIn.json()).user.role,'visitor');
  const cookie=loggedIn.headers.get('Set-Cookie');
  assert.match(cookie,/SameSite=Strict/);
  const room=await mesaLocalTrial(new Request(url(),{headers:{Cookie:cookie.split(';')[0]}}),env);
  assert.equal(room.status,200);
  assert.match(await room.text(),/Mesa autenticada/);
  assert.equal(sql.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,null);
 }finally{sql.close();}
});
