import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {professionalAdmissionEvidenceSQL,professionalAdmissionWaiverOpen} from '../cloudflare/professional-admission-policy.mjs';

test('new waivers fail closed, use a separate switch, and respect the service stop',()=>{
 const env={REGISTRATION_ENABLED:'true',DB:{}};
 assert.equal(professionalAdmissionWaiverOpen(env),false);
 assert.equal(professionalAdmissionWaiverOpen({...env,PROFESSIONAL_ADMISSION_FEE_SUSPENDED:'true'}),true);
 assert.equal(professionalAdmissionWaiverOpen({...env,PROFESSIONAL_ADMISSION_FEE_SUSPENDED:'true',STOP_SERVICE:'true'}),false);
 assert.equal(professionalAdmissionWaiverOpen({...env,PROFESSIONAL_ADMISSION_FEE_SUSPENDED:'true',REGISTRATION_ENABLED:'false'}),false);
});

test('accepts a legacy paid admission or recorded waiver, not pending or reversed fees',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE accounts(id TEXT PRIMARY KEY); CREATE TABLE account_onboarding(account_id TEXT, email_verified_at INTEGER, paid_at INTEGER, activated_at INTEGER, revoked_at INTEGER); CREATE TABLE payhip_admission_payments(account_id TEXT, revoked_at INTEGER);');
  const migration=readFileSync(new URL('../cloudflare/migrations/030_professional_admission_waivers.sql', import.meta.url),'utf8');
  db.exec(migration);db.exec(migration);
  const account=db.prepare('INSERT INTO accounts VALUES(?)');
  const onboarding=db.prepare('INSERT INTO account_onboarding VALUES(?,?,?,?,?)');
  const payhip=db.prepare('INSERT INTO payhip_admission_payments VALUES(?,?)');
  const waiver=db.prepare('INSERT INTO professional_admission_waivers VALUES(?,?)');
  for(const [id,payment,activated,revoked] of [
   ['legacy',11,11,null],['free',null,12,null],['pending',null,null,null],
   ['old-refund',null,12,null],['revoked',null,12,13],['bad-date',null,12,null],['not-verified',null,12,null],
  ]){
   account.run(id);onboarding.run(id,id==='not-verified'?null:10,payment,activated,revoked);
  }
  payhip.run('legacy',null);payhip.run('old-refund',13);
  for(const id of ['free','pending','old-refund','revoked','not-verified'])waiver.run(id,12);
  waiver.run('bad-date',13);
  const allowed=db.prepare(`SELECT a.id FROM accounts a JOIN account_onboarding o ON o.account_id=a.id
   WHERE o.email_verified_at IS NOT NULL AND o.revoked_at IS NULL AND ${professionalAdmissionEvidenceSQL} ORDER BY a.id`).all();
  assert.deepEqual(allowed.map(row=>row.id),['free','legacy']);
 }finally{db.close();}
});

test('private end-to-end: confirmation unlocks a professional account without collecting 2.99',async()=>{
 const {accountRegistration}=await import('../cloudflare/account-registration.mjs');
 const db=new DatabaseSync(':memory:');
 try{
  for(const name of ['001_sessions.sql','002_accounts.sql','003_account_onboarding.sql','004_account_email_verifications.sql','005_registration_email_budget.sql','006_payhip_admission.sql','030_professional_admission_waivers.sql']){
   db.exec(readFileSync(new URL('../cloudflare/migrations/'+name,import.meta.url),'utf8'));
  }
  const DB={prepare(sql){return{bind(...params){return{first:async()=>db.prepare(sql).get(...params),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...params).changes)}})}}}},async batch(stmts){db.exec('BEGIN');try{const results=[];for(const stmt of stmts)results.push(await stmt.run());db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}}};
  const emails=[];
  const env={DB,PROFESSIONAL_ADMISSION_FEE_SUSPENDED:'true',EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'300',EMAIL_DAILY_BUDGET:'20',LOGIN_ENABLED:'true',REGISTRATION_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},EMAIL_SERVICE:{fetch:async r=>{emails.push(await r.json());return new Response(null,{status:202});}}};
  const call=(path,data)=>accountRegistration(new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/auth/'+path,{method:'POST',headers:{Origin:'https://www.studiosb6l.com','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(data)}),env);
  const credentials={email:'isolated-test@invalid.example',password:'An isolated testing password 1436'};
  assert.equal((await call('register',{...credentials,role:'artist',acceptTerms:true})).status,202);
  assert.equal(db.prepare('SELECT verified FROM accounts').get().verified,0);
  assert.equal(emails.length,1);
  const token=new URL(emails[0].verificationUrl).hash.slice('#verify='.length);
  const reply=await call('verify-email',{token});
  assert.equal(reply.status,200);
  assert.deepEqual(await reply.json(),{success:true,emailVerified:true,professionalActive:true,amount:0});
  assert.equal(db.prepare('SELECT role FROM accounts').get().role,'artist');
  assert.equal(db.prepare('SELECT verified FROM accounts').get().verified,1);
  assert.equal(db.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,null);
  assert.equal(db.prepare('SELECT count(*) n FROM payhip_admission_payments').get().n,0);
  assert.equal(db.prepare('SELECT count(*) n FROM professional_admission_waivers').get().n,1);
  for(const name of ['stripe-subscription-checkout-schema.sql','paid-subscription-schema.sql']){
   db.exec(readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8'));
  }
  const accountId=db.prepare('SELECT id FROM accounts').get().id;
  const {canStartSubscription,reserveSubscription}=await import('../cloudflare/managed-subscription-records.mjs');
  const {loadPaidMembership}=await import('../cloudflare/paid-subscription-store.mjs');
  const now=Date.now();
  assert.equal(await canStartSubscription(env,accountId),true);
  assert.equal(await loadPaidMembership(accountId,{...env,PAID_SUBSCRIPTIONS_VERIFIED:'true'},now),null);
  const reservation=await reserveSubscription(DB,accountId,'month','price_fixture',now);
  assert.equal(reservation.account_id,accountId);
  assert.equal(reservation.checkout_id,null);
  assert.equal(db.prepare('SELECT count(*) n FROM paid_subscription_entitlements').get().n,0);
  const studioEnv={...env,PAID_SUBSCRIPTIONS_VERIFIED:'true'};
  for(const name of ['010_ambassador_sessions.sql','015_ambassador_studio_exceptions.sql']){
   db.exec(readFileSync(new URL('../cloudflare/migrations/'+name,import.meta.url),'utf8'));
  }
  assert.equal(await loadPaidMembership(accountId,studioEnv,now,{studio:true}),null);
  // Only a verified subscription ledger fixture grants the paid studio entitlement.
  db.prepare('INSERT INTO paid_subscription_entitlements (account_id,provider_subscription_id,plan,verified_at,paid_until) VALUES(?,?,?,?,?)').run(accountId,'sub_isolated_fixture','PRO_BUSINESS',now-1,now+60000);
  assert.deepEqual(await loadPaidMembership(accountId,studioEnv,now,{studio:true}),{disabled:false,paymentVerified:true,plan:'PRO_BUSINESS',paidUntil:now+60000});
  assert.equal(db.prepare('SELECT count(*) n FROM payhip_admission_payments').get().n,0);
  assert.equal((await call('verify-email',{token})).status,400);
  assert.doesNotMatch(await(await call('resume-admission',credentials)).text(),/checkoutUrl|payhip/);
 }finally{db.close();}
});
