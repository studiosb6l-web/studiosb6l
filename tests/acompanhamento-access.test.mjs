import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {stemsRoutes} from '../cloudflare/stems/routes.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';

async function fixture(t) {
 const raw=new DatabaseSync(':memory:');t.after(()=>raw.close());
 raw.exec(`PRAGMA foreign_keys=ON;
   CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
   CREATE TABLE owner_mfa(account_id TEXT PRIMARY KEY);
   CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER); CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL);
   CREATE TABLE payhip_admission_payments(account_id TEXT PRIMARY KEY,revoked_at INTEGER);
   CREATE TABLE paid_subscription_entitlements(account_id TEXT PRIMARY KEY,plan TEXT, paid_until INTEGER,verified_at INTEGER,revoked_at INTEGER);
   CREATE TABLE ambassador_invites(id TEXT PRIMARY KEY,revoked_at INTEGER,redeemed_by TEXT,redeemed_at INTEGER);
   CREATE TABLE ambassador_grants(account_id TEXT PRIMARY KEY,invite_id TEXT,revoked_at INTEGER); CREATE TABLE ambassador_studio_exceptions(invite_id TEXT PRIMARY KEY,revoked_at INTEGER,granted_at INTEGER);
   CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);`);
 raw.exec(readFileSync(new URL('../cloudflare/stems/allowance.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){return {bind(...params){return {first:async()=>raw.prepare(sql).get(...params),run:async()=>({success:true,meta:raw.prepare(sql).run(...params)}),sql,params};}};},
   async batch(stmt){raw.exec('BEGIN IMMEDIATE');try{const out=stmt.map(({sql,params})=>{const s=raw.prepare(sql);if(sql.trimStart().startsWith('SELECT'))return {success:true,results:s.all(...params)};
   const x=s.run(...params);return {success:true,meta:x};}); raw.exec('COMMIT');return out;}catch(e){raw.exec('ROLLBACK');throw e;}}};
 const tokens={};
 for(const [id,role,plan,mfa] of [['business','artist','PRO_BUSINESS',0],['pro','artist','PRO',0],['visitor','visitor',null,0],['owner','owner',null,1],['owner-no-mfa','owner',null,0],['owner-no-enrol','owner',null,1],['spoof','artist',null,1]]) {
  raw.prepare('INSERT INTO accounts VALUES(?,?,1,0)').run(id,role);
  if(id==='owner')raw.prepare('INSERT INTO owner_mfa VALUES(?)').run(id);
  if(plan){
    raw.prepare('INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES(?,1,1,NULL)').run(id);
    raw.prepare('INSERT INTO payhip_admission_payments VALUES(?,NULL)').run(id);
    raw.prepare('INSERT INTO paid_subscription_entitlements VALUES(?,?,?,1,NULL)').run(id,plan,Date.UTC(2035,0,1));
  }
  const cr=await createSessionToken();tokens[id]=cr.token;raw.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,0,?)').run(cr.hash,id,role,1,mfa,Date.now()+60000);
 }
 let calls=0;
 const env={STEMS_ENABLED:'true',STEMS_MODE:'engine',STEMS_ENGINE_KEY:'fixture-only-long-secret-not-for-production',OWNER_ADMIN_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',
  DB,STEMS_ENGINE:{fetch:async r=>{assert.equal(r.headers.get('Cookie'),null);assert.equal(r.headers.get('Authorization'),null);
     const path=new URL(r.url).pathname;assert.ok(['/api/separar','/api/mp3'].includes(path));assert.equal(await r.text(),'fixture-wav');calls++;
     if(path==='/api/mp3')return new Response('fixture-mp3',{headers:{'Content-Type':'audio/mpeg','X-Audio-True-Peak-dBTP':'-1.2'}});
     return new Response('fixture-binary');}},
  STEMS_ASSETS:{fetch:async()=>new Response('protected-stems')},STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('protected-studio')},
  AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const req=(path,who,headers={},method='GET',body)=>new Request(ACCOUNT_ORIGIN+path,{method,headers:{
  'CF-Connecting-IP':'test-ip',...(who?{Cookie:SESSION_COOKIE+'='+tokens[who]}:{}),...(method==='POST'?{Origin:ACCOUNT_ORIGIN}:{}),...headers},body});
 const api=(path,who,extra,method,body)=>stemsRoutes(req(path,who,extra,method,body),env);
 const use=(who,operation=randomUUID())=>api('/api/stems/use',who,{'X-Studio-Operation':operation},'POST');
 return {raw,DB,env,req,api,use,calls:()=>calls};
}


test('off by default; only the real owner can open the private pilot, no quota writes',async t=>{
 const f=await fixture(t),route='/estudio/stems/acompanhamento.html',status='/api/stems/status';
 const env={...f.env,STEMS_MODE:'browser'};
 assert.equal((await stemsRoutes(f.req(route,'owner'),env)).status,404);
 assert.equal((await (await stemsRoutes(f.req(status,'owner'),env)).json()).accompaniment,undefined);
 const pilot={...env,ACCOMPANIMENT_BROWSER_MODE:'owner'};
 for(const path of [route,'/estudio/stems/acompanhamento.mjs','/estudio/stems/acompanhamento-quality.mjs','/estudio/stems/assets/acompanhamento/piano.wav']){
  assert.equal((await stemsRoutes(f.req(path,'owner'),pilot)).status,200);
  assert.notEqual((await stemsRoutes(f.req(path,'owner-no-mfa'),pilot)).status,200);
  assert.equal((await stemsRoutes(f.req(path,'business'),pilot)).status,404);
 }
 assert.equal((await (await stemsRoutes(f.req(status,'owner'),pilot)).json()).accompanimentOwner,true);
 assert.equal((await (await stemsRoutes(f.req(status,'business'),pilot)).json()).accompaniment,undefined);
 const clients={...env,ACCOMPANIMENT_BROWSER_MODE:'customers'};
 assert.equal((await stemsRoutes(f.req(route,'business'),clients)).status,200);
 assert.equal((await (await stemsRoutes(f.req(status,'business'),clients)).json()).accompanimentOwner,false);
 assert.notEqual((await stemsRoutes(f.req(route,'pro'),clients)).status,200);
 assert.equal(f.raw.prepare('SELECT COUNT(*) AS n FROM stems_use_receipts').get().n,0);
 assert.equal(f.calls(),0);
});
