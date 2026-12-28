import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {studioMedia,studioAccountAvailability} from '../cloudflare/studio-media/routes.mjs';
import {canStartSubscription} from '../cloudflare/managed-subscription-records.mjs';
import {labelTrial,labelTrialEligible,labelTrialMode,LABEL_TRIAL_SECONDS} from '../cloudflare/studio-media/label-free-trial.mjs';

const schema=readFileSync(new URL('../cloudflare/migrations/032_label_free_trials.sql',import.meta.url),'utf8');
const one='123e4567-e89b-42d3-a456-426614174001';
const two='123e4567-e89b-42d3-a456-426614174002';
const aid='free-account';
function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(`
 PRAGMA foreign_keys=ON;
 CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
 CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER);
 CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL);
 CREATE TABLE payhip_admission_payments(account_id TEXT PRIMARY KEY,revoked_at INTEGER);
 CREATE TABLE paid_subscription_entitlements(account_id TEXT PRIMARY KEY,plan TEXT,paid_until INTEGER,verified_at INTEGER,revoked_at INTEGER);
 CREATE TABLE ambassador_invites(id TEXT PRIMARY KEY,revoked_at INTEGER,redeemed_by TEXT,redeemed_at INTEGER);
 CREATE TABLE ambassador_grants(account_id TEXT PRIMARY KEY,invite_id TEXT,revoked_at INTEGER);
 `);
 sql.exec(readFileSync(new URL('../cloudflare/migrations/015_ambassador_studio_exceptions.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../cloudflare/studio-media/allowance.sql',import.meta.url),'utf8'));
 sql.exec(schema);
 sql.exec("INSERT INTO accounts VALUES ('free-account','visitor',1,0),('free-account-2','visitor',1,0),('unverified','visitor',0,0),('disabled','visitor',1,1),('professional','artist',1,0);");
 const db={prepare(query){
  assert.doesNotMatch(query,/^(?:INSERT INTO|UPDATE|DELETE FROM)\s+(?:media_use_receipts|paid_subscription_entitlements|stripe_subscription_checkouts|payhip_admission_payments)\b/i);
  const statement=sql.prepare(query);
  return {bind(...args){return {first:async()=>statement.get(...args)??null,run:async()=>statement.run(...args)};}};
 }};
 return {db,sql};
}
const request=(db,action,operation,now=1000,account=aid,role='visitor')=>labelTrial(db,account,now,{role,action,operation});

test('unverified, disabled, stale-role and absent sessions cannot use the trial',async t=>{
 const {db}=fixture(t);
 for(const userId of ['unverified','disabled','professional','missing']){
  assert.equal(await labelTrialEligible(db,{userId,role:'visitor',verified:true}),false,userId);
  assert.equal((await request(db,'reserve',one,1000,userId)).reason,'sign_in_required');
 }
 for(const s of [null,{userId:aid,role:'visitor',verified:false},{userId:aid,role:'visitor',verified:true,disabled:true},{userId:aid,role:'owner',verified:true}]){
  assert.equal(await labelTrialEligible(db,s),false);
 }
 assert.equal(await labelTrialEligible(db,{userId:aid,role:'visitor',verified:true}),true);
 assert.equal((await labelTrial(db,aid,1000)).remaining,1);
 assert.equal(LABEL_TRIAL_SECONDS,60);
});
test('competing reservations serialize; rejected or cancelled captures do not use the credit',async t=>{
 const {db}=fixture(t);
 const results=await Promise.all([request(db,'reserve',one),request(db,'reserve',two)]);
 assert.equal(results.filter(x=>x.ok).length,1);
 assert.equal(results.find(x=>!x.ok).reason,'trial_in_progress');
 const winner=results[0].ok?one:two, loser=winner===one?two:one;
 assert.equal((await request(db,'complete',loser)).reason,'trial_in_progress');
 assert.equal((await request(db,'download',winner)).reason,'trial_in_progress');
 assert.equal((await request(db,'cancel',loser)).trialState,'in_progress');
 assert.equal((await request(db,'cancel',winner)).remaining,1);
 assert.equal((await request(db,'reserve',loser)).ok,true);
});
test('completed credit is permanent and same operation can retry download without a new credit',async t=>{
 const {db}=fixture(t);
 assert.equal((await request(db,'reserve',one)).ok,true);
 assert.equal((await request(db,'complete',one,2000)).remaining,0);
 assert.equal((await request(db,'complete',one,2001)).ok,true);
 assert.equal((await request(db,'download',one,3000)).ok,true);
 assert.equal((await request(db,'download',one,3_000_000)).ok,true);
 assert.equal((await request(db,'download',two,3000)).reason,'trial_used');
 assert.equal((await request(db,'cancel',one,3000)).trialState,'used');
 assert.equal((await request(db,'reserve',one,3000)).reason,'trial_used');
 assert.equal((await request(db,'reserve',two,3_000_000)).reason,'trial_used');
 assert.equal((await request(db,'reserve',two,3000,'free-account-2')).ok,true);
});
test('expired reservation, identity changes and bad operation IDs cannot consume a free trial',async t=>{
 const {db,sql}=fixture(t);
 assert.equal((await request(db,'reserve','not-a-uuid')).reason,'invalid_trial_operation');
 assert.equal((await request(db,'reserve',one)).ok,true);
 assert.equal((await request(db,'reserve',one,30_000)).ok,true);
 assert.equal((await request(db,'complete',one,121_000)).reason,'trial_lease_expired');
 assert.equal((await request(db,'reserve',two,121_000)).ok,true);
 assert.equal((await request(db,'complete',one,121_001)).reason,'trial_in_progress');
 sql.exec("UPDATE accounts SET disabled=1 WHERE id='free-account';");
 assert.equal((await request(db,'complete',two,121_002)).reason,'sign_in_required');
});

test('real Worker routes gate Label separately, reject cross-origin/body, and never permit free video or Raio-X',async t=>{
 const {db,sql}=fixture(t);
 sql.exec("CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);");
 const token=await createSessionToken();
 sql.prepare("INSERT INTO sessions VALUES(?,'free-account','visitor',1,0,0,?)").run(token.hash,Date.now()+60_000);
 const env={DB:db,LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',
  STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('mock asset')},AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const get=(path,auth=true)=>studioMedia(new Request(ACCOUNT_ORIGIN+path,{headers:{'CF-Connecting-IP':'test-ip',...(auth?{Cookie:SESSION_COOKIE+'='+token.token}:{})}}),env);
 const post=(action,operation,{origin=ACCOUNT_ORIGIN,body}={})=>studioMedia(new Request(ACCOUNT_ORIGIN+'/estudio/label/acesso',
  {method:'POST',headers:{'CF-Connecting-IP':'test-ip',Cookie:SESSION_COOKIE+'='+token.token,Origin:origin,'X-Studio-Operation':operation,'X-Label-Trial-Action':action},...(body?{body}:{})}),env);
 assert.equal((await get('/estudio/label/acesso')).status,401);
 env.LABEL_FREE_TRIAL_ENABLED='true';
 assert.equal((await get('/estudio/label/acesso',false)).status,401);
 assert.equal((await get('/estudio/raio-x/acesso')).status,401);
 assert.equal((await get('/estudio/label/')).headers.get('Permissions-Policy'),'microphone=(self), camera=()');
 assert.equal((await get('/estudio/label/label-pilot.mjs')).status,200);
 assert.equal((await get('/estudio/label/label-pilot.mjs?v=none')).status,404);
 assert.equal((await post('reserve',one,{origin:'https://test.invalid'})).status,403);
 assert.equal((await post('reserve',one,{body:'not-media'})).status,400);
 const available=await(await get('/estudio/label/acesso')).json();
 assert.equal(available.trialState,'available');
 assert.equal(available.trialAccount,'visitor');
 assert.equal(await canStartSubscription(env,aid),false);
 assert.equal((await post('reserve',one)).status,200);
 assert.equal((await post('reserve',two)).status,409);
 assert.equal((await post('complete',one)).status,200);
 assert.equal((await post('download',one)).status,200);
 assert.equal((await post('download',two)).status,409);
 sql.exec("UPDATE accounts SET verified=0 WHERE id='free-account';");
 assert.equal((await get('/estudio/label/acesso')).status,401);
});

test('confirmed free professionals can use trial and continue to Checkout on the unchanged account; paid and former paid never receive a trial',async t=>{
 const {db,sql}=fixture(t);
 sql.exec(`
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);
 INSERT INTO accounts VALUES('free-pro','artist',1,0),('no-waiver','student',1,0),('revoked','producer',1,0),
 ('paid-admission','company',1,0),('paid','venue',1,0),('former-paid','promoter',1,0),('visitor-paid','visitor',1,0),('ambassador','artist',1,0);
 INSERT INTO account_onboarding VALUES('free-pro',1,NULL,NULL,3),('no-waiver',1,NULL,NULL,3),('revoked',1,NULL,4,3),
 ('paid-admission',1,3,NULL,4),('paid',1,NULL,NULL,3),('former-paid',1,NULL,NULL,3),('ambassador',1,NULL,NULL,3);
 INSERT INTO professional_admission_waivers VALUES('free-pro',2),('revoked',2),('paid',2),('former-paid',2),('ambassador',2);
 INSERT INTO ambassador_invites VALUES ('alpha',NULL,'ambassador',2);
 INSERT INTO ambassador_grants VALUES ('ambassador','alpha',NULL);
 INSERT INTO payhip_admission_payments VALUES('paid-admission',NULL);
 INSERT INTO paid_subscription_entitlements VALUES('paid','PRO_BUSINESS',${Date.now()+60_000},1,NULL),('former-paid','PRO_BUSINESS',2,1,3),
 ('visitor-paid','PRO_BUSINESS',2,1,3);
 `);
 const env={DB:db,LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',
  AMBASSADOR_ENABLED:'true',LABEL_FREE_TRIAL_ENABLED:'true',STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('mock asset')},AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const session=(userId,role)=>({userId,role,verified:true,expiresAt:Date.now()+60_000});
 for(const [id,role] of [['no-waiver','student'],['revoked','producer'],['paid-admission','company'],['paid','venue'],['former-paid','promoter'],['visitor-paid','visitor']]){
  assert.equal(await labelTrialEligible(db,session(id,role)),false,id);
  assert.equal((await request(db,'reserve',one,1000,id,role)).reason,'sign_in_required',id);
 }
 assert.equal(await labelTrialEligible(db,session('free-pro','artist')),true);
 assert.equal(await labelTrialEligible(db,session('free-pro','visitor')),false);
 assert.deepEqual(await studioAccountAvailability(env,session('free-pro','artist')),['label']);
 assert.equal(await canStartSubscription(env,'free-pro'),true);
 async function login(account,role){
  const token=await createSessionToken();
  sql.prepare("INSERT INTO sessions VALUES(?,?,?,1,0,0,?)").run(token.hash,account,role,Date.now()+60_000);
  return token.token;
 }
 const cookies=Object.fromEntries(await Promise.all([['free-pro','artist'],['paid','venue'],['former-paid','promoter'],['ambassador','artist']].map(async([id,role])=>[id,await login(id,role)])));
 const call=(account,path='acesso',action)=>studioMedia(new Request(ACCOUNT_ORIGIN+'/estudio/label/'+path,{
  method:action?'POST':'GET',headers:{'CF-Connecting-IP':'test-ip',Cookie:SESSION_COOKIE+'='+cookies[account],
  ...(action?{Origin:ACCOUNT_ORIGIN,'X-Studio-Operation':one,'X-Label-Trial-Action':action}:{})}
 }),env);
 assert.equal((await call('free-pro','')).headers.get('Permissions-Policy'),'microphone=(self), camera=()');
 assert.equal((await(await call('free-pro')).json()).trialAccount,'professional');
 assert.equal((await call('free-pro','acesso','reserve')).status,200);
 assert.equal((await call('free-pro','acesso','complete')).status,200);
 assert.equal((await call('free-pro','acesso','download')).status,200);
 assert.equal(await canStartSubscription(env,'free-pro'),true);
 const paid=await(await call('paid')).json();
 assert.equal(paid.trial,undefined);
 assert.equal(paid.remaining,10);
 assert.equal((await call('paid','')).headers.get('Permissions-Policy'),'microphone=(self), camera=(self)');
 assert.equal((await call('paid','acesso','reserve')).status,400);
 assert.equal((await call('former-paid')).status,403);
 assert.equal(await canStartSubscription(env,'former-paid'),false);
 assert.equal(await canStartSubscription(env,'ambassador'),false);
 assert.deepEqual(await studioAccountAvailability(env,session('ambassador','artist')),[]);
 assert.equal((await call('ambassador')).status,403);
 sql.exec("INSERT INTO paid_subscription_entitlements VALUES('free-pro','PRO_BUSINESS',"+(Date.now()+60_000)+",1,NULL);");
 const upgraded=await(await call('free-pro')).json();
 assert.equal(upgraded.trial,undefined);
 assert.equal(upgraded.remaining,10);
 assert.equal(sql.prepare("SELECT consumed_at IS NOT NULL AS consumed FROM label_free_trials WHERE account_id='free-pro'").get().consumed,1);
});

test('canary configuration is exact, private, and fails closed on mixed or unsafe modes',()=>{
 const id='123e4567-e89b-42d3-a456-426614174003';
 const qa={LABEL_FREE_TRIAL_ENABLED:'false',LABEL_FREE_TRIAL_QA_ENABLED:'true',LABEL_FREE_TRIAL_QA_ACCOUNT_ID:id};
 const signedIn={userId:id,verified:true};
 assert.equal(labelTrialMode({},signedIn),null);
 assert.equal(labelTrialMode(qa),null);
 assert.equal(labelTrialMode(qa,signedIn),'qa');
 assert.equal(labelTrialMode(qa,{...signedIn,verified:false}),null);
 assert.equal(labelTrialMode(qa,{...signedIn,disabled:true}),null);
 assert.equal(labelTrialMode(qa,{...signedIn,userId:id.toUpperCase()}),null);
 assert.equal(labelTrialMode(qa,{...signedIn,userId:' '+id}),null);
 for(const options of [
  {...qa,LABEL_FREE_TRIAL_ENABLED:'true'},
  {...qa,LABEL_FREE_TRIAL_ENABLED:'TRUE'},
  {...qa,LABEL_FREE_TRIAL_QA_ENABLED:'TRUE'},
  {...qa,LABEL_FREE_TRIAL_QA_ACCOUNT_ID:undefined},
  {...qa,LABEL_FREE_TRIAL_QA_ACCOUNT_ID:'person@example.invalid'},
  {...qa,LABEL_FREE_TRIAL_QA_ACCOUNT_ID:id+','+two},
  {...qa,LABEL_FREE_TRIAL_QA_ACCOUNT_ID:id+' '},
  {...qa,LABEL_FREE_TRIAL_ENABLED:'true',LABEL_FREE_TRIAL_QA_ENABLED:'false'},
 ])assert.equal(labelTrialMode(options,signedIn),null,JSON.stringify(options));
 assert.equal(labelTrialMode({LABEL_FREE_TRIAL_ENABLED:'true',LABEL_FREE_TRIAL_QA_ENABLED:'false'}),'public');
 assert.equal(labelTrialMode({LABEL_FREE_TRIAL_ENABLED:'true'}),'public');
});
test('private canary admits only the exact verified account and never advertises public trial',async t=>{
 const {db,sql}=fixture(t),qa='123e4567-e89b-42d3-a456-426614174003',other='123e4567-e89b-42d3-a456-426614174004';
 sql.exec(`
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);
 INSERT INTO accounts VALUES('${qa}','artist',1,0),('${other}','artist',1,0);
 INSERT INTO account_onboarding VALUES('${qa}',1,NULL,NULL,3),('${other}',1,NULL,NULL,3);
 INSERT INTO professional_admission_waivers VALUES('${qa}',2),('${other}',2);
 `);
 const keys={};
 for(const [id,role] of [[qa,'artist'],[other,'artist'],[aid,'visitor']]){
  const token=await createSessionToken();
  sql.prepare("INSERT INTO sessions VALUES(?,?,?,1,0,0,?)").run(token.hash,id,role,Date.now()+60_000);
  keys[id]=token.token;
 }
 const env={DB:db,LABEL_RECORDING_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',
  LABEL_FREE_TRIAL_ENABLED:'false',LABEL_FREE_TRIAL_QA_ENABLED:'true',LABEL_FREE_TRIAL_QA_ACCOUNT_ID:qa,
  PROFESSIONAL_ADMISSION_FEE_SUSPENDED:'true',PROFESSIONAL_ADMISSION_FREE_PUBLIC:'true',REGISTRATION_ENABLED:'true',
  STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('mock asset')},AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const call=(account,path='acesso',action,operation=one)=>studioMedia(new Request(ACCOUNT_ORIGIN+'/estudio/label/'+path,{
  method:action?'POST':'GET',headers:{'CF-Connecting-IP':'test-ip',...(account?{Cookie:SESSION_COOKIE+'='+keys[account]}:{}),
   'X-Label-Trial-Account-Id':qa,
   ...(action?{Origin:ACCOUNT_ORIGIN,'X-Studio-Operation':operation,'X-Label-Trial-Action':action}:{})}
 }),env);
 const session=(userId)=>({userId,role:'artist',verified:true,expiresAt:Date.now()+60_000});
 assert.deepEqual(await studioAccountAvailability(env,session(qa)),['label']);
 assert.deepEqual(await studioAccountAvailability(env,session(other)),[]);
 const anon=await call(null,'');
 assert.equal(anon.status,401);
 assert.doesNotMatch(await anon.text(),/conta profissional gratuita|experimentar|QA|canary/i);
 assert.equal((await call(aid)).status,401);
 assert.equal((await call(other)).status,403);
 assert.equal((await call(other,'acesso','reserve')).status,403);
 assert.equal((await call(other,'label-pilot.mjs')).status,403);
 const status=await(await call(qa)).json();
 assert.equal(status.trialAccount,'professional');
 assert.equal(status.remaining,1);
 assert.doesNotMatch(JSON.stringify(status),new RegExp(qa,'i'));
 assert.equal((await call(qa,'')).headers.get('Permissions-Policy'),'microphone=(self), camera=()');
 assert.equal((await call(qa,'acesso','reserve')).status,200);
 assert.equal((await call(qa,'acesso','complete')).status,200);
 assert.equal((await call(qa,'acesso','download')).status,200);
 assert.equal((await call(qa,'acesso','reserve',two)).status,409);
 sql.exec("UPDATE accounts SET verified=0 WHERE id='"+qa+"'");
 assert.equal((await call(qa)).status,403);
 sql.exec("UPDATE accounts SET verified=1 WHERE id='"+qa+"'");
 env.LABEL_FREE_TRIAL_ENABLED='true';
 assert.equal((await call(qa)).status,403);
 assert.equal((await call(other)).status,403);
 env.LABEL_FREE_TRIAL_ENABLED='false';
 env.LABEL_FREE_TRIAL_QA_ENABLED='false';
 assert.equal((await call(qa)).status,403);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM label_free_trials WHERE consumed_at IS NOT NULL").get().n,1);
});
