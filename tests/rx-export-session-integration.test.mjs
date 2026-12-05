import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {loadActiveAmbassadorGrant} from '../cloudflare/ambassador-entitlement-store.mjs';
import {WEBSITE_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {reserveRxExport} from '../cloudflare/raio-x-export/route.mjs';
import {quotaDDL} from '../cloudflare/raio-x-export/quota.mjs';
import {resolveSession} from '../cloudflare/session-guard.mjs';
import {SESSION_COOKIE,createSessionToken} from '../cloudflare/session-tokens.mjs';

// No Worker deployment, Stripe, R2 or browser media here. Join the existing
// route to the actual session and ambassador queries against the same DB;
// paid status is an explicitly simulated server-side fixture.
async function fixture(t) {
 const sql = new DatabaseSync(':memory:');
 t.after(() => sql.close());
 sql.exec(quotaDDL + `; CREATE TABLE sessions(token_hash PRIMARY KEY,user_id,role,verified,mfa_verified,disabled,expires_at);
  CREATE TABLE accounts(id PRIMARY KEY,disabled,verified,role);
  CREATE TABLE account_onboarding(account_id PRIMARY KEY,email_verified_at,revoked_at);
  CREATE TABLE ambassador_invites(id PRIMARY KEY,revoked_at,redeemed_by,redeemed_at);
  CREATE TABLE ambassador_grants(account_id PRIMARY KEY,invite_id,revoked_at);
  CREATE TABLE paid_fixture(account_id PRIMARY KEY,tier,status);`);
 const DB={prepare:s=>({bind:(...args)=>({first:async()=>sql.prepare(s).get(...args)??null})})};
 const env={DB,AMBASSADOR_ENABLED:'true'};
 const now=Date.now();
 const start=Date.UTC(2026,11,1),end=Date.UTC(2027,0,1);
 for(const [id,tier] of [['business','PRO_BUSINESS'],['intermediate','INTERMEDIATE']]){
  sql.prepare("INSERT INTO accounts VALUES (?,0,1,'member')").run(id);
  sql.prepare("INSERT INTO account_onboarding VALUES (?,1,NULL)").run(id);
  sql.prepare("INSERT INTO paid_fixture VALUES (?,?,'active_paid')").run(id,tier);
 }
 const cookies={};
 for(const [id,expires] of [['business',now+60000],['intermediate',now+60000],['expired',now-60000]]){
  const {token,hash}=await createSessionToken();
  cookies[id]=SESSION_COOKIE+'='+token;
  sql.prepare("INSERT INTO sessions VALUES (?,?,'member',1,0,0,?)").run(hash,id==='expired'?'business':id,expires);
 }
 const send=(id,format,body={format})=>reserveRxExport(new Request(WEBSITE_ORIGIN+'/api/rx-export', {
  method:'POST',headers:{Origin:WEBSITE_ORIGIN,'Content-Type':'application/json',...(id?{Cookie:cookies[id]}:{})},body:JSON.stringify(body)
 }),{
  enabled:true,origin:WEBSITE_ORIGIN,db:DB,now:()=>start+500,rateLimit:async()=>true,
  resolveAccount:async request=>{
   const session=await resolveSession(request,env);
   if(!session)return null;
   const accountId=session.userId;
   const ambassadorActive=await loadActiveAmbassadorGrant(env,accountId);
   const p=await DB.prepare('SELECT tier,status FROM paid_fixture WHERE account_id=?').bind(accountId).first();
   return {accountId,ambassadorActive,subscription:p&&{...p,accountId,source:'verified_subscription',monthlyQuotaPeriodStart:start,monthlyQuotaPeriodEnd:end}};
  }
 });
 const used=id=>sql.prepare('SELECT used FROM rx_export_quota WHERE account_id=?').get(id)?.used??0;
 return {sql,send,used};
}
test('hashed account sessions reserve their own MP3/WAV quotas, with the eleventh denied',async t=>{
 const {send,used}=await fixture(t);
 assert.equal((await send(null,'mp3')).status,401);
 assert.equal((await send('expired','wav')).status,401);
 assert.equal((await send('business','mp3')).status,403);
 assert.equal((await send('intermediate','wav')).status,403);
 assert.equal((await send('business','wav',{format:'wav',accountId:'intermediate'})).status,400);
 assert.equal(used('business'),0);
 assert.equal(used('intermediate'),0);
 const results=await Promise.all(Array.from({length:11},()=>send('business','wav')));
 assert.equal(results.filter(r=>r.status===200).length,10);
 assert.equal(results.filter(r=>r.status===409).length,1);
 assert.equal((await send('intermediate','mp3')).status,200);
 assert.equal(used('business'),10);
 assert.equal(used('intermediate'),1);
});
test('a fresh real grant lookup blocks a paid ambassador and a revoked membership cannot reserve',async t=>{
 const {sql,send,used}=await fixture(t);
 assert.equal((await send('business','wav')).status,200);
 sql.exec("INSERT INTO ambassador_invites VALUES ('i',NULL,'business',1); INSERT INTO ambassador_grants VALUES ('business','i',NULL)");
 const ambassador=await send('business','wav');
 assert.equal(ambassador.status,403);
 assert.equal((await ambassador.json()).error,'ambassador_blocked');
 sql.exec("UPDATE ambassador_grants SET revoked_at=1; UPDATE paid_fixture SET status='revoked' WHERE account_id='business'");
 const revoked=await send('business','wav');
 assert.equal(revoked.status,403);
 assert.equal((await revoked.json()).error,'paid_subscription_required');
 assert.equal(used('business'),1);
});
