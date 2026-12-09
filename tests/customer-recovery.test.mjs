import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {customerRecovery,customerRecoveryConfigured} from '../cloudflare/customer-recovery.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {verifyPassword} from '../cloudflare/password-verifier.mjs';
import {hashSessionToken} from '../cloudflare/session-tokens.mjs';

const dbFixture=new DatabaseSync(':memory:');
dbFixture.exec(`
 CREATE TABLE accounts(id TEXT PRIMARY KEY, email TEXT UNIQUE, role TEXT, verified INTEGER, disabled INTEGER, password_hash TEXT);
 CREATE TABLE owner_mfa(account_id TEXT PRIMARY KEY);
 CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INTEGER,revoked_at INTEGER);
 CREATE TABLE sessions(user_id TEXT);
 CREATE TABLE account_email_send_locks(account_id TEXT PRIMARY KEY REFERENCES accounts(id),available_after INTEGER);
 CREATE TABLE registration_email_budget(day TEXT PRIMARY KEY,used INTEGER);
 INSERT INTO accounts VALUES
 ('artist','artist@example.test','artist',1,0,'old'),
 ('visitor','visitor@example.test','visitor',1,0,'old'),
 ('owner','owner@example.test','owner',1,0,'owner-old'),
 ('disabled','disabled@example.test','artist',1,1,'old'),
 ('pending','pending@example.test','artist',0,0,'old'),
 ('staff','staff@example.test','staff',1,0,'old'),
 ('no-verified-email','no-verified-email@example.test','artist',1,0,'old');
 INSERT INTO account_onboarding VALUES('artist',1,NULL),('visitor',1,NULL),('owner',1,NULL),('disabled',1,NULL),('pending',NULL,NULL),('staff',1,NULL),('no-verified-email',NULL,NULL);
 INSERT INTO sessions VALUES ('artist'),('artist'),('owner');
`);
dbFixture.exec(readFileSync(new URL('../cloudflare/migrations/015_customer_recovery.sql',import.meta.url),'utf8'));
const DB={
 prepare(sql){return {bind(...args){const s=dbFixture.prepare(sql);return {
   run(){return {meta:{changes:s.run(...args).changes}};},
   first(){return s.get(...args);}
 };}};},
 batch(stmts){dbFixture.exec('BEGIN');try{const results=stmts.map(stmt=>stmt.run());dbFixture.exec('COMMIT');return results;}catch(e){dbFixture.exec('ROLLBACK');throw e;}}
};
const env={DB,LOGIN_ENABLED:'true',CUSTOMER_RECOVERY_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
 EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'30',EMAIL_DAILY_BUDGET:'15',REGISTRATION_EMAIL_PROVIDER:'brevo',
 BREVO_SENDER_VERIFIED:'true',REGISTRATION_FROM_EMAIL:'studio@example.test',BREVO_API_KEY:'fictional-fixture-not-a-key'};
const mails=[],jobs=[];
const ctx={waitUntil(job){jobs.push(job);}};
async function transport(address,request){
 assert.equal(address,'https://api.brevo.com/v3/smtp/email');
 assert.equal(request.redirect,'manual');
 mails.push(JSON.parse(request.body));return Response.json({messageId:'fixture-id'},{status:201});
}
function call(path,data,overrides={},headers={}){
 return customerRecovery(new Request(ACCOUNT_ORIGIN+'/api/auth/recovery/'+path,{method:'POST',
  headers:{Origin:ACCOUNT_ORIGIN,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},body:JSON.stringify(data)}),
  {...env,...overrides},ctx,{transport});
}
const flush=()=>Promise.all(jobs.splice(0));
const read=(sql,...args)=>dbFixture.prepare(sql).get(...args);

test('starts privately with generic responses and a fixed one-use email target',async()=>{
 const known=await call('start',{email:' ARTIST@example.test '});
 assert.equal(known.status,202);
 const publicResult=await known.json();
 await flush();
 assert.equal(mails.length,1);
 assert.deepEqual(mails[0].to,[{email:'artist@example.test'}]);
 const url=new URL(mails[0].textContent.split('\n')[1]);
 assert.equal(url.origin,ACCOUNT_ORIGIN);
 assert.equal(url.pathname,'/conta/recuperar/');
 assert.match(url.hash,/^#reset=[A-Za-z0-9_-]{43}$/);
 const hash=await hashSessionToken(url.hash.slice(7));
 assert.equal(read('SELECT token_hash FROM customer_password_resets WHERE account_id=?','artist').token_hash,hash);
 for(const email of ['artist@example.test','unknown@example.test','owner@example.test','disabled@example.test','pending@example.test','staff@example.test','no-verified-email@example.test']){
   const res=await call('start',{email});
   assert.equal(res.status,202);
   assert.deepEqual(await res.json(),publicResult);
   await flush();
 }
 assert.equal(mails.length,1);
 assert.equal(read('SELECT used FROM registration_email_budget').used,1);
});

test('rejects mismatched passwords, redeems once, rotates verifier and invalidates only customer sessions',async()=>{
 const token=new URL(mails[0].textContent.split('\n')[1]).hash.slice(7);
 const password='local fixture updated password';
 assert.equal((await call('redeem',{token,password,passwordConfirmation:'different value'})).status,400);
 const res=await call('redeem',{token,password,passwordConfirmation:password});
 assert.equal(res.status,200);
 assert.match(res.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal(await verifyPassword(password,read('SELECT password_hash FROM accounts WHERE id=?','artist').password_hash),true);
 assert.equal(read('SELECT COUNT(*) AS n FROM sessions WHERE user_id=?','artist').n,0);
 assert.equal(read('SELECT COUNT(*) AS n FROM sessions WHERE user_id=?','owner').n,1);
 assert.equal((await call('redeem',{token,password,passwordConfirmation:password})).status,400);
});

test('rejects expired links, wrong origin, exhausted rate limit, and unconfigured or disabled mail',async()=>{
 assert.equal(customerRecoveryConfigured({...env,REGISTRATION_EMAIL_PROVIDER:'',EMAIL_SERVICE:{fetch:transport}}),false);
 assert.equal((await call('start',{email:'visitor@example.test'},{CUSTOMER_RECOVERY_ENABLED:'false'})).status,503);
 assert.equal((await call('start',{email:'visitor@example.test'},{},{Origin:'https://www.studiosb6l.com'})).status,403);
 assert.equal((await call('start',{email:'visitor@example.test'},{AUTH_RATE_LIMIT:{limit:async()=>({success:false})}})).status,429);
 assert.equal((await call('start',{email:'visitor@example.test'})).status,202);
 await flush();
 assert.equal(mails.length,2);
 const token=new URL(mails[1].textContent.split('\n')[1]).hash.slice(7);
 dbFixture.prepare('UPDATE customer_password_resets SET expires_at=0 WHERE account_id=?').run('visitor');
 const password='yet another local fixture password';
 assert.equal((await call('redeem',{token,password,passwordConfirmation:password})).status,400);
 assert.equal(read('SELECT password_hash FROM accounts WHERE id=?','visitor').password_hash,'old');
});
