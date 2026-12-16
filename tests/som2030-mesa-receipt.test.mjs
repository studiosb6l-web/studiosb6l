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
   CREATE TABLE ambassador_grants(account_id TEXT PRIMARY KEY,invite_id TEXT,revoked_at INTEGER);
   CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);`);
 raw.exec(readFileSync(new URL('../cloudflare/migrations/015_ambassador_studio_exceptions.sql',import.meta.url),'utf8'));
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
test('Som 2030 private opt-in requires current plan + existing receipt without another debit',async t=>{
 const f=await fixture(t),id=randomUUID(),url='/api/stems/som2030-access';
 const env={...f.env,STEMS_MODE:'browser',STEMS_ENGINE_KEY:undefined,STEMS_ENGINE:undefined,SOM2030_PRIVATE_PILOT:'true'};
 const state=()=>f.raw.prepare('SELECT count(*) n FROM stems_browser_receipts').get().n;
 const get=(who,operation,flags={})=>stemsRoutes(f.req(url,who,operation==null?{}:{'X-Studio-Operation':operation}),{...env,...flags});
 assert.equal((await get('business',id,{SOM2030_PRIVATE_PILOT:'false'})).status,404);
 assert.equal((await get('business',id,{STEMS_MODE:'engine',STEMS_ENGINE_KEY:f.env.STEMS_ENGINE_KEY,STEMS_ENGINE:f.env.STEMS_ENGINE})).status,404);
 const status=async flag=>(await (await stemsRoutes(f.req('/api/stems/status','business'),{...env,SOM2030_PRIVATE_PILOT:flag})).json()).som2030;
 assert.equal(await status('true'),true);
 assert.equal(await status('false'),undefined);
 assert.equal(await status('owner'),undefined);
 assert.equal((await get('business',id,{SOM2030_PRIVATE_PILOT:'owner'})).status,404);
 assert.equal((await get('owner',id,{SOM2030_PRIVATE_PILOT:'owner'})).status,200);
 assert.equal((await get('owner-no-mfa',id,{SOM2030_PRIVATE_PILOT:'owner'})).status,401);
 const withFlag={...env,SOM2030_PRIVATE_PILOT:'owner'};
 const ownerStatus=await (await stemsRoutes(f.req('/api/stems/status','owner'),withFlag)).json();
 assert.equal(ownerStatus.unlimited,true);
 assert.equal(ownerStatus.som2030,true);
 assert.equal((await stemsRoutes(f.req('/estudio/stems/som2030-panel.mjs','business'),withFlag)).status,404);
 assert.equal((await get(undefined,id)).status,401);
 assert.equal((await get('pro',id)).status,403);
 assert.equal((await get('owner-no-mfa',id)).status,401);
 assert.equal((await get('business','x')).status,400);
 const first=await (await get('business')).json();
 assert.equal(first.ok,true);assert.equal(first.som2030,true);
 assert.match(first.som2030HandoffSession,/^[0-9a-f]{64}$/);
 assert.equal((await (await get('business')).json()).som2030HandoffSession,first.som2030HandoffSession);
 assert.notEqual((await (await get('owner')).json()).som2030HandoffSession,first.som2030HandoffSession);
 assert.equal((await (await get('pro')).json()).som2030HandoffSession,undefined);
 assert.equal((await get('business',id)).status,403);
 assert.equal(state(),0);
 const reserve=()=>stemsRoutes(f.req('/api/stems/use','business',{'X-Studio-Operation':id},'POST'),env);
 assert.equal((await reserve()).status,200);
 for(let i=0;i<4;i++)assert.equal((await stemsRoutes(f.req('/api/stems/use','business',{'X-Studio-Operation':randomUUID()},'POST'),env)).status,200);
 for(let i=0;i<2;i++)assert.deepEqual(await (await get('business',id)).json(),{ok:true,som2030:true});
 assert.equal((await get('business',randomUUID())).status,403);
 assert.equal((await get('owner',randomUUID())).status,200);
 assert.equal(state(),5);
 const stale=randomUUID();
 const d=new Date(); f.raw.prepare('INSERT INTO stems_browser_receipts VALUES(?,?,?)').run('business',stale,Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-1,1));
 assert.equal((await get('business',stale)).status,409);
 f.raw.prepare('UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id=?').run('business');
 assert.equal((await get('business',id)).status,403);
 assert.equal(state(),6);
 assert.equal((await stemsRoutes(f.req('/estudio/stems/som2030-panel.mjs','owner'),{...env,SOM2030_PRIVATE_PILOT:'false'})).status,404);
 assert.equal((await stemsRoutes(f.req('/estudio/stems/som2030-panel.mjs','owner'),env)).status,200);
 assert.equal((await stemsRoutes(f.req('/estudio/stems/som2030-panel.mjs'),env)).status,401);
});
