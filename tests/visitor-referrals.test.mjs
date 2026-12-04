import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {visitorReferralApi,attachVisitorReferral,confirmVisitorReferral} from '../cloudflare/visitor-referrals.mjs';
import {createSessionToken} from '../cloudflare/session-tokens.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';

const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
async function fixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INT,disabled INT); CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INT,activated_at INT); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id TEXT,role TEXT,verified INT,mfa_verified INT,disabled INT,expires_at INT); INSERT INTO accounts VALUES ('a','visitor',1,0),('b','visitor',0,0),('c','visitor',0,0); INSERT INTO account_onboarding VALUES ('b',NULL,NULL),('c',NULL,NULL);");
 sql.exec(readFileSync(new URL('../cloudflare/migrations/015_visitor_referrals.sql',import.meta.url),'utf8'));
 const auth=await createSessionToken();
 sql.prepare("INSERT INTO sessions VALUES (?,'a','visitor',1,0,0,?)").run(auth.hash,Date.now()+3600000);
 const env={VISITOR_ENABLED:'true',VISITOR_REFERRALS_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
 DB:{prepare(query){return {bind(...values){return {first:async()=>sql.prepare(query).get(...values),run:async()=>({meta:{changes:sql.prepare(query).run(...values).changes}})};}};}}};
 const req=(method,{source=origin,token=auth.token}={})=>new Request(origin+'/api/visitor-referral',{method,headers:{Origin:source,'CF-Connecting-IP':'192.0.2.1',...(token?{Authorization:'Bearer '+token}:{})}});
 const activate=id=>{sql.prepare('UPDATE accounts SET verified=1 WHERE id=?').run(id);sql.prepare("UPDATE account_onboarding SET email_verified_at=1,activated_at=1 WHERE account_id=?").run(id);};
 const issue=async()=>{const r=await visitorReferralApi(req('POST'),env);assert.equal(r.status,200);const d=await r.json();return new URL(d.url).hash.slice('#referral='.length);};
 const count=async()=>{const r=await visitorReferralApi(req('GET'),env);assert.equal(r.status,200);return (await r.json()).confirmed;};
 return {env,sql,req,activate,issue,count};
}
test('only authenticated owners of a valid member account can manage links; feature is off by default',async()=>{
 const {env,req}=await fixture();
 assert.equal((await visitorReferralApi(req('GET'),{...env,VISITOR_REFERRALS_ENABLED:undefined})).status,503);
 assert.equal((await visitorReferralApi(req('POST',{source:'https://example.test'}),env)).status,403);
 assert.equal((await visitorReferralApi(req('POST',{token:null}),env)).status,401);
 const html=await accountPortal({...env,RUNTIME_READY:true,VISITOR_READY:true}).text();
 assert.match(html,/Criar ligação pessoal/);
 const off=await accountPortal({...env,VISITOR_REFERRALS_ENABLED:'false',RUNTIME_READY:true,VISITOR_READY:true}).text();
 assert.doesNotMatch(off,/Criar ligação pessoal/);
});
test('opaque link does not identify the member; duplicates and self-invites do not count',async()=>{
 const {env,sql,req,issue,count,activate}=await fixture();
 const token=await issue();
 assert.match(token,/^[A-Za-z0-9_-]{43}$/);
 assert.notEqual(sql.prepare('SELECT token_hash FROM visitor_invites').get().token_hash,token);
 assert.equal((await visitorReferralApi(req('POST'),env)).status,429);
 await attachVisitorReferral(env,'a',token);
 await attachVisitorReferral(env,'b',token);
 await attachVisitorReferral(env,'b',token);
 await confirmVisitorReferral(env,'b');assert.equal(await count(),0);
 activate('b');await confirmVisitorReferral(env,'b');await confirmVisitorReferral(env,'b');assert.equal(await count(),1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM visitor_referrals').get().n,1);
});
test('revoked links cannot turn pending or later signups into confirmed referrals',async()=>{
 const {env,req,issue,count,activate}=await fixture();
 const token=await issue();
 await attachVisitorReferral(env,'b',token);
 assert.equal((await visitorReferralApi(req('DELETE'),env)).status,200);
 await attachVisitorReferral(env,'c',token);
 activate('b');activate('c');
 await confirmVisitorReferral(env,'b');await confirmVisitorReferral(env,'c');
 assert.equal(await count(),0);
});
