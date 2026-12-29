import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {resolveSession} from '../cloudflare/session-guard.mjs';
import {stemsRoutes,stemsEnabled} from '../cloudflare/stems/routes.mjs';
import {verifiedStudioOwner} from '../cloudflare/stems/admin.mjs';
import {provenanceRoute} from '../cloudflare/provenance/routes.mjs';

const bind=raw=>({prepare(sql){return {first:async()=>raw.prepare(sql).get(),bind(...params){return {first:async()=>raw.prepare(sql).get(...params),run:async()=>({meta:raw.prepare(sql).run(...params)})};}};}});
test('Mesa uses existing owner/MFA session; live-mode seal requires domain, limiter and separate initialized database',async t=>{
 const account=new DatabaseSync(':memory:'),records=new DatabaseSync(':memory:');
 t.after(()=>{account.close();records.close();});
 account.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INT,disabled INT); CREATE TABLE owner_mfa(account_id TEXT PRIMARY KEY); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INT,mfa_verified INT,disabled INT,expires_at INT); INSERT INTO accounts VALUES ('qa','owner',1,0); INSERT INTO owner_mfa VALUES ('qa');");
 records.exec(readFileSync(new URL('../cloudflare/provenance/schema.sql',import.meta.url),'utf8'));
 const token=await createSessionToken();
 account.prepare("INSERT INTO sessions VALUES (?,'qa','owner',1,1,0,?)").run(token.hash,Date.now()+60000);
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey); jwk.kid='qa-ephemeral';
 const pub=await crypto.subtle.exportKey('jwk',pair.publicKey); pub.kid=jwk.kid;
 const env={DB:bind(account),PROVENANCE_DB:bind(records),PROVENANCE_ENABLED:'true',PROVENANCE_DEPLOYMENT_VERIFIED:'true',
  PROVENANCE_RATE_LIMIT:{limit:async()=>({success:true})},PROVENANCE_SIGNING_KEY_JWK:JSON.stringify(jwk),PROVENANCE_PUBLIC_KEYS_JSON:JSON.stringify([pub]),
  AUTH_RATE_LIMIT:{limit:async()=>({success:true})},STEMS_ENABLED:'true',STEMS_MODE:'browser',STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('fixture-mesa')},OWNER_ADMIN_ENABLED:'true'};
 const owner=async r=>verifiedStudioOwner(await resolveSession(r,env),env);
 const req=(path,auth=false,method='GET',body)=>new Request(ACCOUNT_ORIGIN+path,{method,headers:{'CF-Connecting-IP':'192.0.2.1',...(auth?{Cookie:SESSION_COOKIE+'='+token.token}:{}),...(method==='POST'?{'Content-Type':'application/json',Origin:ACCOUNT_ORIGIN}:{})},body});
 assert.ok(stemsEnabled(env));assert.ok(!stemsEnabled({...env,PREVIEW_ISOLATED:'true'}));
 assert.equal((await stemsRoutes(req('/estudio/stems/'),env)).status,401);
 assert.equal((await stemsRoutes(req('/estudio/stems/',true),env)).status,200);
 const post=(auth,overrides={})=>provenanceRoute(req('/api/provenance/seals',auth,'POST',JSON.stringify({hash_sha256:'1'.repeat(64),title:'Exemplar sintético',isrc:'QT9BX0000000'})),{...env,...overrides},{owner});
 assert.equal((await post(true,{PROVENANCE_ENABLED:'false'})).status,404);
 assert.equal((await post(true,{PROVENANCE_RATE_LIMIT:null})).status,404);
 assert.equal((await post(true)).status,503);
 records.prepare("INSERT INTO provenance_environment VALUES (1,'live')").run();
 assert.equal((await post(false)).status,403);
 assert.equal((await post(true,{PROVENANCE_RATE_LIMIT:{limit:async()=>({success:false})}})).status,429);
 const issued=await post(true);assert.equal(issued.status,201);
 const record=await issued.json();const m=JSON.parse(record.manifest_json);assert.equal(m.test_only,false);assert.equal(m.isni,'');assert.equal(m.timestamp_status,'not_attested');
 assert.equal((await provenanceRoute(req('/verify/'+record.id),env)).status,200);
 account.exec("UPDATE sessions SET mfa_verified=0");
 assert.equal((await post(true)).status,403);
 assert.equal((await stemsRoutes(req('/estudio/stems/',true),env)).status,401);
});
