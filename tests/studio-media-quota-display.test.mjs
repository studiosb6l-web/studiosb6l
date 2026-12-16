import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {createSessionToken, SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {studioMedia} from '../cloudflare/studio-media/routes.mjs';

test('RAIO-X and LABEL expose the same consumed and remaining counts and UTC reset, including exhausted POST',async t=>{
 const before=Date.UTC(2026,11,31,23,59,59),reset=Date.UTC(2027,0,1);
 const clock=t.mock.method(Date,'now',()=>before);
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec(`
 CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
 CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER); CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL);
 CREATE TABLE payhip_admission_payments(account_id TEXT PRIMARY KEY,revoked_at INTEGER);
 CREATE TABLE paid_subscription_entitlements(account_id TEXT PRIMARY KEY,plan TEXT,paid_until INTEGER,verified_at INTEGER,revoked_at INTEGER);
 CREATE TABLE ambassador_invites(id TEXT PRIMARY KEY,revoked_at INTEGER,redeemed_by TEXT,redeemed_at INTEGER);
 CREATE TABLE ambassador_grants(account_id TEXT PRIMARY KEY,invite_id TEXT,revoked_at INTEGER);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);
 INSERT INTO accounts VALUES('b','artist',1,0);
 INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES('b',1,1,NULL);
 INSERT INTO payhip_admission_payments VALUES('b',NULL);
 INSERT INTO paid_subscription_entitlements VALUES('b','PRO_BUSINESS',${Date.UTC(2027,2,1)},1,NULL);
 `);
 sqlite.exec(readFileSync(new URL('../cloudflare/migrations/015_ambassador_studio_exceptions.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../cloudflare/studio-media/allowance.sql',import.meta.url),'utf8'));
 const token=await createSessionToken();
 sqlite.prepare("INSERT INTO sessions VALUES(?,'b','artist',1,0,0,?)").run(token.hash,Date.UTC(2027,2,1));
 const env={
  DB:{
   prepare(sql){return {bind(...params){return {sql,params,first:async()=>sqlite.prepare(sql).get(...params)};}};},
   async batch(statements){
    sqlite.exec('BEGIN IMMEDIATE');
    try{
     const result=statements.map(({sql,params})=>sql.trimStart().startsWith('SELECT')
      ?{success:true,results:sqlite.prepare(sql).all(...params)}
      :{success:true,meta:sqlite.prepare(sql).run(...params)});
     sqlite.exec('COMMIT');return result;
    }catch(error){sqlite.exec('ROLLBACK');throw error;}
   }
  },
  LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',
  STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('media')},AUTH_RATE_LIMIT:{limit:async()=>({success:true})}
 };
 const call=(panel,operation,{format,receipt=false}={})=>studioMedia(new Request(ACCOUNT_ORIGIN+'/estudio/'+panel+'/acesso',{
  method:operation&&!receipt?'POST':'GET',headers:{
   'CF-Connecting-IP':'test-ip',Cookie:SESSION_COOKIE+'='+token.token,
   ...(operation?{Origin:ACCOUNT_ORIGIN,'X-Studio-Operation':operation}:{}) ,...(format?{'X-Studio-Format':format}:{})
  }
 }),env);
 const quota=(used,endsAt=reset)=>({ok:true,remaining:10-used,endsAt,limit:10,used});
 sqlite.exec("INSERT INTO ambassador_invites VALUES('invite',NULL,'b',1); INSERT INTO ambassador_grants VALUES('b','invite',NULL)");
 for(const panel of ['raio-x','label']){
  assert.equal((await call(panel)).status,403);
  assert.equal((await call(panel,randomUUID())).status,403);
 }
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM media_use_receipts').get().n,0);
 sqlite.exec("UPDATE ambassador_grants SET revoked_at=1 WHERE account_id='b'");
 assert.deepEqual(await(await call('label')).json(),quota(0));
 let operation;
 for(let i=1;i<=10;i++) {
  operation=randomUUID();
  const response=await call(i%2?'label':'raio-x',operation);
  assert.equal(response.status,200);assert.deepEqual(await response.json(),quota(i));
 }
 for(const panel of ['raio-x','label']){
  assert.deepEqual(await(await call(panel)).json(),quota(10));
  const denied=await call(panel,randomUUID());assert.equal(denied.status,409);
  assert.deepEqual(await denied.json(),{...quota(10),ok:false,reason:'quota_exhausted'});
 }
 assert.deepEqual(await(await call('raio-x',operation)).json(),quota(10));
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM media_use_receipts').get().n,10);
 clock.mock.mockImplementation(()=>reset);
 assert.deepEqual(await(await call('label')).json(),quota(0,Date.UTC(2027,1,1)));

 // The same protected browser path now also supports paid Intermédio MP3
 // analyses. This does not change the existing Business export semantics.
 sqlite.exec("UPDATE paid_subscription_entitlements SET plan='MASTER_PRO' WHERE account_id='b'");
 assert.equal((await call('raio-x')).status,403);
 env.RAIO_X_INTERMEDIATE_ENABLED='true';
 const policy={mp3Only:true,chargeOnAnalysis:true};
 const feb=Date.UTC(2027,1,1);
 assert.deepEqual(await(await call('raio-x')).json(),{...quota(0,feb),...policy});
 assert.equal((await call('label')).status,403);
 assert.equal((await call('label',randomUUID(),{format:'mp3'})).status,403);
 assert.equal((await call('raio-x',randomUUID(),{format:'wav'})).status,415);
 assert.equal((await call('raio-x',randomUUID(),{format:'mp3',receipt:true})).status,409);
 assert.deepEqual(await(await call('raio-x')).json(),{...quota(0,feb),...policy});
 const ids=Array.from({length:11},()=>randomUUID());
 const responses=await Promise.all(ids.map(operation=>call('raio-x',operation,{format:'mp3'})));
 assert.equal(responses.filter(r=>r.status===200).length,10);
 assert.equal(responses.filter(r=>r.status===409).length,1);
 const latest=ids[responses.findLastIndex(r=>r.status===200)];
 assert.deepEqual(await(await call('raio-x',latest,{format:'mp3',receipt:true})).json(),{...quota(10,feb),...policy});
 assert.deepEqual(await(await call('raio-x',latest,{format:'mp3'})).json(),{...quota(10,feb),...policy});
 assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM media_use_receipts WHERE format='mp3'").get().n,10);
 clock.mock.mockImplementation(()=>feb);
 assert.equal((await call('raio-x',latest,{format:'mp3',receipt:true})).status,409);
 const march=Date.UTC(2027,2,1);
 assert.deepEqual(await(await call('raio-x')).json(),{...quota(0,march),...policy});
 sqlite.exec("UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id='b'");
 assert.equal((await call('raio-x',randomUUID(),{format:'mp3'})).status,403);
});
