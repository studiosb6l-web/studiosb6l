import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';
test('paid membership requires admission, verified subscription and no revocation',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,verified INTEGER,disabled INTEGER); CREATE TABLE account_onboarding(account_id TEXT,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER); CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL); CREATE TABLE payhip_admission_payments(account_id TEXT,revoked_at INTEGER); INSERT INTO accounts VALUES('a',1,0); INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES('a',1,2,NULL);");
 sql.exec(readFileSync('cloudflare/paid-subscription-schema.sql','utf8'));
 sql.exec("INSERT INTO paid_subscription_entitlements VALUES('a','fixture','PRO_BUSINESS',10,2000,NULL)");
 const env={PAID_SUBSCRIPTIONS_VERIFIED:'true',DB:{prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)}}}}}};
 const load=()=>loadPaidMembership('a',env,1000);
 assert.equal(await load(),null);
 sql.exec("INSERT INTO payhip_admission_payments VALUES('a',NULL)");
 assert.equal((await load()).plan,'PRO_BUSINESS');
 sql.exec("UPDATE paid_subscription_entitlements SET revoked_at=900");
 assert.equal(await load(),null);
 sql.exec("UPDATE paid_subscription_entitlements SET revoked_at=NULL,paid_until=1000");
 assert.equal(await load(),null);
 sql.exec("UPDATE paid_subscription_entitlements SET paid_until=2000; UPDATE payhip_admission_payments SET revoked_at=900");
 assert.equal(await load(),null);
 }finally{sql.close();}
});


test('the Intermédio migration preserves live plans and revocations',()=>{
 const sql=new DatabaseSync(':memory:');
 try {
  sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY); INSERT INTO accounts VALUES('pro'),('business'),('intermedio')");
  const schema=readFileSync(new URL('../cloudflare/paid-subscription-schema.sql',import.meta.url),'utf8');
  sql.exec(schema.replace("'PRO','MASTER_PRO','PRO_BUSINESS'","'PRO','PRO_BUSINESS'"));
  sql.exec("INSERT INTO paid_subscription_entitlements VALUES ('pro','sub_pro','PRO',1,5,NULL),('business','sub_business','PRO_BUSINESS',2,6,3)");
  const old=sql.prepare('SELECT * FROM paid_subscription_entitlements ORDER BY account_id').all();
  const migration=readFileSync(new URL('../cloudflare/migrations/intermedio/0001_expand_paid_subscription_plans.sql',import.meta.url),'utf8');
  sql.exec('BEGIN;'+migration+'COMMIT;');
  assert.deepEqual(sql.prepare('SELECT * FROM paid_subscription_entitlements ORDER BY account_id').all(),old);
  assert.deepEqual(sql.prepare('SELECT * FROM paid_subscription_entitlements_before_intermedio ORDER BY account_id').all(),old);
  sql.exec("INSERT INTO paid_subscription_entitlements VALUES ('intermedio','sub_mid','MASTER_PRO',1,5,NULL)");
  assert.throws(()=>sql.exec("UPDATE paid_subscription_entitlements SET plan='VISITOR' WHERE account_id='intermedio'"),/CHECK constraint/);
 }finally{sql.close();}
});
