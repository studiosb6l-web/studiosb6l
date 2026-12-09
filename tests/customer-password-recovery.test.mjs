import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {authReadiness} from '../cloudflare/auth-readiness.mjs';
import {hashPassword,verifyPassword} from '../cloudflare/password-verifier.mjs';
import {hashSessionToken} from '../cloudflare/session-tokens.mjs';
import {login} from '../cloudflare/login-worker.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';
import {customerPasswordRecovery as route,RECOVERY_PAGE,RECOVERY_REQUEST,RECOVERY_COMPLETE} from '../cloudflare/customer-password-recovery.mjs';

const request=(path,data,headers={})=>new Request(ACCOUNT_ORIGIN+path,data===undefined?undefined:{method:'POST',headers:{Origin:ACCOUNT_ORIGIN,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},body:JSON.stringify(data)});
const oldPassword='CustomerFixtureOld!1',newPassword='CustomerFixtureNew!2';
const migrations=['001_sessions','002_accounts','003_account_onboarding','005_registration_email_budget','013_visitor_accounts','016_customer_password_recovery'];
function fixture(){
 const sql=new DatabaseSync(':memory:');
 for(const name of migrations)sql.exec(readFileSync(new URL('../cloudflare/migrations/'+name+'.sql',import.meta.url),'utf8'));
 const emails=[],requests=[];
 const statement=(query,args=[])=>({
  bind:(...values)=>statement(query,values),
  first:async()=>sql.prepare(query).get(...args),
  run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}})
 });
 const env={DB:{prepare:statement,async batch(items){sql.exec('BEGIN');try{const results=[];for(const item of items)results.push(await item.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}},
  LOGIN_ENABLED:'true',PASSWORD_RECOVERY_ENABLED:'true',RATE_LIMIT_VERIFIED:'true',VISITOR_ENABLED:'true',
  EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'20',EMAIL_DAILY_BUDGET:'3',PASSWORD_RECOVERY_EMAIL_SERVICE_READY:'true',
  AUTH_RATE_LIMIT:{limit:async ({key})=>(requests.push(key),{success:true})},
  EMAIL_SERVICE:{fetch:async r=>(emails.push(await r.json()),assert.equal(new URL(r.url).pathname,'/password-recovery'),new Response(null,{status:201}))}
 };
 const add=(id,role,hash,{verified=1,disabled=0}={})=>sql.prepare('INSERT INTO accounts VALUES (?,?,?,?,?,?,?)').run(id,id+'@example.invalid',role,hash,verified,disabled,Date.now());
 const session=(id,role='visitor')=>sql.prepare('INSERT INTO sessions VALUES (?,?,?,1,0,0,?)').run(id.padEnd(64,'a'),id,role,Date.now()+60000);
 const token=(index=0)=>new URLSearchParams(new URL(emails[index].resetUrl).hash.slice(1)).get('reset');
 const send=(email,ctx)=>route(request(RECOVERY_REQUEST,{email}),env,ctx);
 const finish=(token,password=newPassword)=>route(request(RECOVERY_COMPLETE,{token,password}),env);
 return {sql,env,emails,requests,add,session,token,send,finish};
}
test('request replies are identical for customers, nonexistent, disabled and owner; only confirmed customer gets an email',async()=>{
 const x=fixture();x.add('visitor','visitor','old');x.add('admin','owner','old');
 x.add('disabled','artist','old',{disabled:1});x.add('unconfirmed','artist','old',{verified:0});
 assert.equal((await authReadiness(x.env)).enabled,true);
 const queued=[];const ctx={waitUntil(task){queued.push(task)}};
 const result=await Promise.all(['visitor','none','admin','disabled','unconfirmed'].map(id=>x.send(id+'@example.invalid',ctx)));
 for(const r of result){assert.equal(r.status,202);assert.deepEqual(await r.json(),{success:true});}
 await Promise.all(queued);
 assert.equal(x.emails.length,1);assert.equal(x.emails[0].to,'visitor@example.invalid');
 assert.equal(new URL(x.emails[0].resetUrl).search,'');
 const row=x.sql.prepare('SELECT * FROM customer_password_resets').get();
 assert.notEqual(row.token_hash,x.token());assert.equal(row.token_hash,await hashSessionToken(x.token()));
 assert.ok(row.expires_at>Date.now());assert.ok(row.expires_at<=Date.now()+1800000);
 assert.equal(x.requests.length,5);assert.ok(x.requests.every(k=>k==='password-recovery:192.0.2.1'));
});
test('successful reset atomically removes both links and customer sessions without changing another user or plan',async()=>{
 const x=fixture();const old=await hashPassword(oldPassword);
 x.add('customer','visitor',old);x.add('admin','owner',old);x.add('other','visitor',old);
 x.session('customer');x.session('admin','owner');x.session('other');
 x.sql.prepare('INSERT INTO account_onboarding(account_id,checkout_reference_hash,paid_at) VALUES (?,?,?)').run('customer','b'.repeat(64),100);
 await x.send('customer@example.invalid');
 x.sql.prepare('UPDATE account_email_send_locks SET available_after=0').run();
 await x.send('customer@example.invalid');
 assert.notEqual(x.token(0),x.token(1));
 assert.equal((await x.finish(x.token(0))).status,400);
 assert.equal((await x.finish(x.token(1))).status,200);
 assert.equal((await x.finish(x.token(1))).status,400);
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM customer_password_resets').get().n,0);
 assert.deepEqual(x.sql.prepare('SELECT user_id FROM sessions ORDER BY user_id').all().map(row=>row.user_id),['admin','other']);
 assert.equal(x.sql.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,100);
 const changed=x.sql.prepare("SELECT password_hash FROM accounts WHERE id='customer'").get().password_hash;
 assert.equal(await verifyPassword(newPassword,changed),true);
 assert.equal((await login(request('/api/auth/login',{email:'customer@example.invalid',password:oldPassword}),x.env)).status,401);
 assert.equal((await login(request('/api/auth/login',{email:'customer@example.invalid',password:newPassword}),x.env)).status,200);
 // Model a verifier that began reading old credentials before the reset.
 const db=x.env.DB;const stale={...x.env,DB:{...db,prepare(query){return query.startsWith('SELECT id,role,password_hash')?{bind(){return {first:async()=>({id:'customer',role:'visitor',password_hash:old,verified:1,disabled:0})}}}:db.prepare(query)}}};
 const staleResult=await login(request('/api/auth/login',{email:'customer@example.invalid',password:oldPassword}),stale);
 assert.equal(staleResult.status,401);assert.equal(staleResult.headers.get('Set-Cookie'),null);
});
test('rate limit, shared quota, verified onboarding and expiry are enforced; recovery never activates a plan',async()=>{
 const x=fixture();x.add('pending','artist','old',{verified:0});x.add('another','producer','old');
 x.sql.prepare('INSERT INTO account_onboarding(account_id,checkout_reference_hash,email_verified_at) VALUES (?,?,?)').run('pending','c'.repeat(64),100);
 x.sql.prepare('INSERT INTO registration_email_budget VALUES (?,?)').run(new Date().toISOString().slice(0,10),2);
 assert.equal((await x.send('pending@example.invalid')).status,202);
 assert.equal((await x.send('pending@example.invalid')).status,202);
 assert.equal((await x.send('another@example.invalid')).status,202);assert.equal(x.emails.length,1);
 assert.equal(x.sql.prepare('SELECT used FROM registration_email_budget').get().used,3);
 assert.equal(x.sql.prepare("SELECT verified FROM accounts WHERE id='pending'").get().verified,0);
 x.sql.prepare('UPDATE customer_password_resets SET expires_at=0').run();
 assert.equal((await x.finish(x.token())).status,400);
 x.env.AUTH_RATE_LIMIT.limit=async()=>({success:false});
 assert.equal((await x.send('pending@example.invalid')).status,429);
});
test('portal gate and origin protections do not disclose secrets',async()=>{
 const x=fixture();
 assert.equal((await route(request(RECOVERY_PAGE),{...x.env,PASSWORD_RECOVERY_ENABLED:'false'})).status,404);
 assert.equal((await route(request(RECOVERY_REQUEST,{email:'visitor@example.invalid'},{Origin:'https://example.invalid'}),x.env)).status,400);
 assert.equal((await route(request(RECOVERY_REQUEST,{email:'x'.repeat(3000)}),x.env)).status,400);
 assert.equal((await route(request(RECOVERY_PAGE+'?reset=secret'),x.env)).status,404);
 const page=await route(request(RECOVERY_PAGE),x.env);
 assert.equal(page.headers.get('Referrer-Policy'),'no-referrer');
 assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 assert.match(page.headers.get('Cache-Control'),/no-store/);
 assert.match(await page.text(),/history\.replaceState/);
 assert.match(await accountPortal({RUNTIME_READY:true,RECOVERY_READY:true}).text(),/Esqueci-me da palavra-passe/);
 assert.doesNotMatch(await accountPortal({RUNTIME_READY:true}).text(),/Esqueci-me da palavra-passe/);
});

test('an email change invalidates the old address link and partial migrations fail closed',async()=>{
 const x=fixture();x.add('customer','visitor','old');await x.send('customer@example.invalid');
 x.sql.prepare("UPDATE accounts SET email='new-address@example.invalid' WHERE id='customer'").run();
 assert.equal((await x.finish(x.token())).status,400);
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM customer_password_resets').get().n,0);
 x.sql.prepare('UPDATE account_email_send_locks SET available_after=0').run();
 await x.send('new-address@example.invalid');
 assert.equal(x.emails[1].to,'new-address@example.invalid');
 x.sql.exec('DROP TRIGGER customer_email_changed');
 assert.equal((await x.finish(x.token(1))).status,400);
 assert.equal(x.sql.prepare("SELECT password_hash FROM accounts WHERE id='customer'").get().password_hash,'old');
});
