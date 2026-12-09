import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../cloudflare/artists-api-entry.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {persistRecurringEntitlement} from '../cloudflare/recurring-entitlement-reconcile.mjs';

async function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 for(const n of [
  'migrations/001_sessions','migrations/002_accounts','migrations/003_account_onboarding',
  'migrations/006_payhip_admission','migrations/009_professional_profiles','migrations/011_master_professional_entitlements','migrations/013_visitor_accounts','paid-subscription-schema','text-classes-schema'
 ])sql.exec(readFileSync(new URL('../cloudflare/'+n+'.sql',import.meta.url),'utf8'));
 const run=(q,...args)=>sql.prepare(q).run(...args);
 const tokens={},profiles={},now=Date.now();
 for(const user of ['teacher','otherTeacher','learner','peer','visitor','business','basicPro','pending']){
  const role=user==='visitor'?'visitor':'artist';
  const {token,hash}=await createSessionToken();
  tokens[user]=token;
  run('INSERT INTO accounts VALUES (?,?,?,?,1,0,?)',user,user+'@invalid.example',role,'not-a-password',now);
  run('INSERT INTO sessions VALUES (?,?,?,1,0,0,?)',hash,user,role,now+86400000);
  profiles[user]=crypto.randomUUID();
  run('INSERT INTO professional_profiles (id,account_id,kind,data,submission_id,updated_at) VALUES (?,?,?,?,?,?)',
   profiles[user],user,'musician','{}','fixture',now);
  if(['learner','peer','business','basicPro','pending'].includes(user)){
   run('INSERT INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES (?,?,?,?)',user,hash,now-5000,now-5000);
   run('INSERT INTO payhip_admission_payments VALUES (?,?,?,NULL)','admission-'+user,user,now-5000);
   if(user==='learner'||user==='peer')run('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)',
    user,'sub-'+user,'MASTER_PRO',now-5000,now+86400000);
   if(user==='business'||user==='basicPro')run('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)',
    user,'plan-'+user,user==='business'?'PRO_BUSINESS':'PRO',now-5000,now+86400000);
  }
  if(user.toLowerCase().endsWith('teacher'))run('INSERT INTO text_class_trainers VALUES (?,?,NULL)',user,now-5000);
 }
 const DB={prepare(q){return {bind(...args){const stmt=sql.prepare(q);return {
  async first(){return stmt.get(...args)??null;},
  async all(){return {results:stmt.all(...args)};},
  async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}
 };}};}};
 const env={DB,TEXT_CLASSES_ENABLED:'true',TEXT_CLASSES_CAPACITY_VERIFIED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',TRANSMISSIONS_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const request=(user,path,body,override={},origin=ACCOUNT_ORIGIN)=>{
  const headers={'CF-Connecting-IP':'192.0.2.10'};
  if(origin)headers.Origin=origin;
  if(user)headers.Cookie=SESSION_COOKIE+'='+tokens[user];
  if(body)headers['Content-Type']='application/json';
  return worker.fetch(new Request(ACCOUNT_ORIGIN+path,{headers,method:body?'POST':'GET',body:body&&JSON.stringify(body)}),{...env,...override});
 };
 const call=(user,body,override,origin)=>request(user,'/api/text-classes',body,override,origin);
 return {call,request,run,profiles,now,DB};
}

test('actual Worker flow: approved trainer creates and assigns, only an eligible paid pupil answers, then receives the correction',async t=>{
 const f=await fixture(t);
 const page=await f.request('teacher','/aulas/');
 assert.equal(page.status,200);
 assert.equal(page.headers.get('Cache-Control'),'private, no-store');
 const html=await page.text(),script=html.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/);
 assert.match(html,/Lições, exercícios e correções privadas/);
 assert.ok(page.headers.get('Content-Security-Policy').includes("'nonce-"+script[1]+"'"));
 assert.doesNotThrow(()=>new Function(script[2]));
 assert.equal((await f.call('teacher',{action:'create',title:'Mistura de som',lesson:'Equilibra a voz.',exercise:'Explica a tua sequência de ajustes.'})).status,200);
 const lessonId=(await (await f.call('teacher')).json()).modules[0].id;
 for(const invalid of ['visitor','basicPro','pending'])assert.equal((await f.call('teacher',{action:'assign',lessonId,profileId:f.profiles[invalid]})).status,403);
 assert.equal((await f.call('otherTeacher',{action:'assign',lessonId,profileId:f.profiles.learner})).status,403);
 assert.equal((await f.call('teacher',{action:'assign',lessonId,profileId:f.profiles.learner})).status,200);
 const assigned=(await (await f.call('learner')).json()).received;
 assert.equal(assigned.length,1);
 assert.equal(assigned[0].lesson,'Equilibra a voz.');
 const assignmentId=assigned[0].id;
 assert.deepEqual((await (await f.call('peer')).json()).received,[]);
 assert.equal((await f.call('peer',{action:'answer',assignmentId,answer:'Texto'})).status,403);
 assert.equal((await f.call('teacher',{action:'feedback',assignmentId,feedback:'Ainda não.'})).status,403);
 assert.equal((await f.call('learner',{action:'answer',assignmentId,answer:'Primeiro ajusto o nível.'})).status,200);
 assert.equal((await f.call('learner',{action:'answer',assignmentId,answer:'Outra resposta.'})).status,403);
 assert.equal((await f.call('otherTeacher',{action:'feedback',assignmentId,feedback:'Não autorizado.'})).status,403);
 assert.equal((await f.call('teacher',{action:'feedback',assignmentId,feedback:'Experimenta também reduzir a compressão.'})).status,200);
 assert.equal((await (await f.call('learner')).json()).received[0].feedback,'Experimenta também reduzir a compressão.');
 assert.equal((await f.call('teacher',{action:'revoke',assignmentId})).status,200);
 assert.deepEqual((await (await f.call('learner')).json()).received,[]);
});

test('rejects unpaid membership, revoked trainer, unavailable configuration and hidden video flag',async t=>{
 const f=await fixture(t);
 assert.equal((await f.request(null,'/aulas/')).status,302);
 for(const user of ['visitor','basicPro','pending'])assert.ok([401,403].includes((await f.call(user)).status));
 assert.equal((await f.call('learner',null,{TEXT_CLASSES_ENABLED:'false'})).status,503);
 assert.equal((await f.call('learner',null,{PAID_SUBSCRIPTIONS_VERIFIED:'false'})).status,503);
 assert.equal((await f.call('learner',null,{PREVIEW_ISOLATED:'true'})).status,503);
 assert.equal((await f.call('learner',null,{STOP_SERVICE:'true'})).status,503);
 assert.equal((await f.request('teacher','/api/transmissions/status')).status,503);
 assert.equal((await f.call('teacher',{action:'create',title:'L',lesson:'L',exercise:'E'},{},null)).status,403);
 assert.equal((await f.call('teacher',{action:'create',title:'L',lesson:'L',exercise:'E'},{},'https://www.studiosb6l.com')).status,403);
 f.run("UPDATE paid_subscription_entitlements SET revoked_at=? WHERE account_id='learner'",f.now);
 assert.equal((await f.call('learner')).status,403);
 f.run("UPDATE text_class_trainers SET revoked_at=? WHERE account_id='teacher'",f.now);
 assert.equal((await f.call('teacher')).status,403);
});

test('the teacher can reuse a lesson, but the fifth exercise in a month is not assigned',async t=>{
 const f=await fixture(t);
 for(let i=0;i<5;i++){
  const title='Aula '+i;
  assert.equal((await f.call('teacher',{action:'create',title,lesson:'Lição',exercise:'Exercício'})).status,200);
  const lessonId=(await (await f.call('teacher')).json()).modules.find(m=>m.title===title).id;
  assert.equal((await f.call('teacher',{action:'assign',lessonId,profileId:f.profiles.learner})).status,i<4?200:403);
  if(i===0)assert.equal((await f.call('teacher',{action:'assign',lessonId,profileId:f.profiles.peer})).status,200);
 }
 assert.equal((await (await f.call('learner')).json()).received.length,4);
 assert.equal((await (await f.call('peer')).json()).received.length,1);
});


test('verified monthly PRO BUSINESS reconciliation turns text access on, and refund turns it off',async t=>{
 const f=await fixture(t);
 const mapping={test_monthly:{plan:'PRO_BUSINESS',interval:'month'}};
 const price={id:'test_monthly',active:true,currency:'eur',type:'recurring',unit_amount:1499,recurring:{interval:'month',interval_count:1}};
 const renewal={accountId:'pending',subscriptionId:'mock-recurring-pro',observedAt:f.now-3000,status:'active',invoicePaid:true,
  admissionVerified:true,paidUntil:f.now+86400000,price};
 const persist=async patch=>persistRecurringEntitlement(f.DB,{...renewal,...patch},mapping,f.now);
 assert.equal((await f.call('pending')).status,403);
 assert.equal(await persist({invoicePaid:false}),false);
 assert.equal((await f.call('pending')).status,403);
 assert.equal(await persist({price:{...price,unit_amount:499}}),false);
 assert.equal(await persist({}),true);
 assert.equal((await f.call('pending')).status,200);
 assert.equal(await persist({observedAt:f.now-2000,status:'refunded'}),true);
 assert.equal((await f.call('pending')).status,403);
 assert.equal(await persist({}),false);
 assert.equal((await f.call('pending')).status,403);
});


test('Intermediate monthly and annual and PRO BUSINESS qualify, but basic PRO and unverified or expired entries do not',async t=>{
 const f=await fixture(t);
 for(const user of ['learner','peer','business'])assert.equal((await f.call(user)).status,200);
 assert.equal((await f.call('basicPro')).status,403);
 f.run("UPDATE paid_subscription_entitlements SET revoked_at=? WHERE account_id='learner'",f.now);
 assert.equal((await f.call('learner')).status,403);
 f.run("UPDATE paid_subscription_entitlements SET paid_until=? WHERE account_id='peer'",f.now);
 assert.equal((await f.call('peer')).status,403);
});

test('signed-in discovery reveals only an eligible account without returning class data',async t=>{
 const f=await fixture(t);
 const status=(id,env={})=>f.request(id,'/api/text-classes/status',null,env);
 assert.equal((await status(null)).status,401);
 for(const id of ['teacher','learner','peer','business'])assert.deepEqual(await (await status(id)).json(),{success:true});
 assert.equal((await status('visitor')).status,401);
 assert.equal((await status('basicPro')).status,403);
 assert.equal((await status('pending')).status,403);
 assert.equal((await status('learner',{TEXT_CLASSES_CAPACITY_VERIFIED:'false'})).status,503);
 assert.equal((await f.request('teacher','/api/text-classes/status',{action:'create'})).status,405);
});

for(const [interval,unit_amount] of [['month',999],['year',9990]]){
 test('canonical verified Intermédio '+interval+' grants access, then refund revokes it',async t=>{
  const f=await fixture(t), priceId='price_fixture_intermediate_'+interval;
  const price={id:priceId,active:true,currency:'eur',type:'recurring',unit_amount,recurring:{interval,interval_count:1}};
  const mapping={[priceId]:{plan:'MASTER_PRO',interval}};
  const renewal={accountId:'pending',subscriptionId:'sub-mock-intermediate',observedAt:f.now-3000,status:'active',invoicePaid:true,
   admissionVerified:true,paidUntil:f.now+86400000,price};
  assert.equal((await f.call('pending')).status,403);
  const persist=patch=>persistRecurringEntitlement(f.DB,{...renewal,...patch},mapping,f.now);
  assert.equal(await persist({invoicePaid:false}),false);
  assert.equal((await f.call('pending')).status,403);
  assert.equal(await persist({}),true);
  assert.equal((await f.call('pending')).status,200);
  assert.equal(await persist({observedAt:f.now-2000,status:'refunded'}),true);
  assert.equal((await f.call('pending')).status,403);
 });
}
