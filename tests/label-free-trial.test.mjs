import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {studioMedia} from '../cloudflare/studio-media/routes.mjs';
import {labelTrial,labelTrialEligible,LABEL_TRIAL_SECONDS} from '../cloudflare/studio-media/label-free-trial.mjs';

const schema=readFileSync(new URL('../cloudflare/migrations/032_label_free_trials.sql',import.meta.url),'utf8');
const one='123e4567-e89b-42d3-a456-426614174001';
const two='123e4567-e89b-42d3-a456-426614174002';
const aid='free-account';
function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY, role TEXT, verified INTEGER, disabled INTEGER);");
 sql.exec(schema);
 sql.exec("INSERT INTO accounts VALUES ('free-account','visitor',1,0),('free-account-2','visitor',1,0),('unverified','visitor',0,0),('disabled','visitor',1,1),('professional','artist',1,0);");
 const db={prepare(query){
  assert.doesNotMatch(query,/media_use_receipts|subscription|payment/i);
  const statement=sql.prepare(query);
  return {bind(...args){return {first:async()=>statement.get(...args)??null,run:async()=>statement.run(...args)};}};
 }};
 return {db,sql};
}
const request=(db,action,operation,now=1000,account=aid)=>labelTrial(db,account,now,{action,operation});

test('only a currently verified and enabled visitor account can use the trial',async t=>{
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
 assert.equal(LABEL_TRIAL_SECONDS,30);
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
 assert.equal((await(await get('/estudio/label/acesso')).json()).trialState,'available');
 assert.equal((await post('reserve',one)).status,200);
 assert.equal((await post('reserve',two)).status,409);
 assert.equal((await post('complete',one)).status,200);
 assert.equal((await post('download',one)).status,200);
 assert.equal((await post('download',two)).status,409);
 sql.exec("UPDATE accounts SET verified=0 WHERE id='free-account';");
 assert.equal((await get('/estudio/label/acesso')).status,401);
});
