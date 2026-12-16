import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {stemsRoutes} from '../cloudflare/stems/routes.mjs';
import {studioMedia} from '../cloudflare/studio-media/routes.mjs';
import {ownerPortal} from '../cloudflare/owner-portal.mjs';
import {createHash} from 'node:crypto';
import {accountStemsAllowance} from '../cloudflare/stems/allowance.mjs';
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
test('real session and paid ledger enforce entry, terms, origin and API availability', async t=>{
 const f=await fixture(t);
 assert.equal((await f.api('/api/stems/status')).status,401);
 for(const user of ['pro','visitor','spoof','owner-no-enrol'])assert.equal((await f.api('/api/stems/status',user)).status,403);
 assert.equal((await f.api('/api/stems/status','owner-no-mfa')).status,401);
 assert.match(await (await f.api('/estudio/stems/','pro')).text(),/upgrade/);
 assert.equal((await f.api('/estudio/stems/main.css','visitor')).status,403);
 assert.equal((await f.api('/estudio/stems/main.css','business')).status,200);
 assert.equal((await f.api('/api/stems/use','business',{Origin:'https://example.test','X-Studio-Operation':randomUUID()},'POST')).status,403);
 assert.equal((await f.api('/api/stems/use','business',{'X-Studio-Operation':'not-id'},'POST')).status,400);
 assert.equal((await stemsRoutes(f.req('/api/stems/status','business'),{...f.env,PREVIEW_ISOLATED:'true'})).status,503);
 assert.equal((await stemsRoutes(f.req('/api/stems/status','business'),{...f.env,STEMS_ENGINE:undefined})).status,503);
});
test('atomic monthly cap, retry, failed-origin denial, separation and active membership recheck', async t=>{
 const f=await fixture(t),id=randomUUID();
 const s=await f.api('/api/stems/status','business');assert.equal((await s.json()).remaining,5);
 const before=await f.api('/api/stems/separate','business',{'X-Studio-Operation':id,'Content-Type':'audio/wav'},'POST','fixture-wav');assert.equal(before.status,403);
 assert.equal((await f.use('business',id)).status,200);
 const many=await Promise.all(Array.from({length:12},()=>f.use('business')));
 assert.equal(many.filter(r=>r.status===200).length,4);assert.equal(many.filter(r=>r.status===429).length,8);
 assert.equal((await (await f.use('business',id)).json()).remaining,0);
 const sep=await f.api('/api/stems/separate','business',{'X-Studio-Operation':id,'Content-Type':'audio/wav'},'POST','fixture-wav');
 assert.equal(await sep.text(),'fixture-binary');assert.equal(f.calls(),1);
 const second=await f.api('/api/stems/separate','business',{'X-Studio-Operation':id,'Content-Type':'audio/wav'},'POST','different-wav');
 assert.equal(second.status,409);assert.equal(f.calls(),1);
 assert.equal(f.raw.prepare('SELECT COUNT(*) AS n FROM stems_use_receipts').get().n,5);
 f.raw.prepare('UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id=?').run('business');
 assert.equal((await f.use('business',id)).status,403);
 assert.equal((await f.api('/api/stems/separate','business',{'X-Studio-Operation':id,'Content-Type':'audio/wav'},'POST','fixture-wav')).status,403);
});
test('month rolls at UTC midnight; previous receipts cannot be replayed', async t=>{
 const {DB}=await fixture(t);const op=randomUUID();
 const dec=Date.UTC(2026,11,31,23,59,59), jan=Date.UTC(2027,0,1);
 assert.equal((await accountStemsAllowance(DB,'business',{now:dec,operationId:op,mode:'use'})).remaining,4);
 assert.equal((await accountStemsAllowance(DB,'business',{now:jan})).remaining,5);
 assert.equal((await accountStemsAllowance(DB,'business',{now:jan,operationId:op,mode:'use'})).error,'operation_expired');
});
test('real enrolled MFA owner bypasses both independent quotas, not emergency stop', async t=>{
 const f=await fixture(t),env={...f.env,PAID_SUBSCRIPTIONS_VERIFIED:'false'};
 const page=await stemsRoutes(f.req('/administracao/painel-audio/','owner'),env);
 assert.equal(page.status,200);assert.match(await page.text(),/raio-x.*label.*stems/);
 for(const p of ['/estudio/label/','/estudio/raio-x/']) {
   assert.equal((await studioMedia(f.req(p,'owner'),env)).status,200);
   assert.deepEqual(await (await studioMedia(f.req(p+'acesso','owner',{},'POST'),env)).json(),{ok:true,unlimited:true,remaining:null,endsAt:null});
   assert.equal((await studioMedia(f.req(p,'owner',{Origin:'https://evil.example'}),env)).status,403);
 }
 assert.equal((await stemsRoutes(f.req('/estudio/stems/','owner'),env)).status,200);
 for(let i=0;i<8;i++){const out=await stemsRoutes(f.req('/api/stems/use','owner',{'X-Studio-Operation':randomUUID()},'POST'),env);assert.equal((await out.json()).unlimited,true);}
 assert.equal(f.raw.prepare('SELECT COUNT(*) AS n FROM stems_use_receipts').get().n,0);
 assert.equal((await stemsRoutes(f.req('/estudio/stems/','owner'),{...env,STOP_SERVICE:'true'})).status,503);
 assert.equal((await f.api('/administracao/painel-audio/','spoof')).status,403);
});
test('administrator portal exposes trusted panel entry and script CSP remains exact', async ()=>{
 const res=ownerPortal(),text=await res.text();
 for(const panel of ["raio-x","label","stems"])assert.ok(text.includes('href="/estudio/'+panel+'/"'));
 const [,script]=/<script>([\s\S]*?)<\/script>/.exec(text);
 assert.ok(res.headers.get('Content-Security-Policy').includes("sha256-"+createHash('sha256').update(script).digest('base64')));
});

test('MP3 uses the same durable receipt and never spends or claims the separation lease', async t=>{
 const f=await fixture(t),id=randomUUID(),h={'X-Studio-Operation':id,'Content-Type':'audio/wav'};
 const render=who=>f.api('/api/stems/mp3',who,h,'POST','fixture-wav');
 assert.equal((await render('business')).status,403);
 assert.equal((await render('pro')).status,403);
 assert.equal((await render(undefined)).status,401);
 assert.equal((await f.use('business',id)).status,200);
 for(let i=0;i<2;i++){
  const r=await render('business'); assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'audio/mpeg');assert.equal(r.headers.get('X-Audio-True-Peak-dBTP'),'-1.2');
  assert.equal(await r.text(),'fixture-mp3');
 }
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_use_receipts').get().n,1);
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_separation_runs').get().n,0);
 const sep=await f.api('/api/stems/separate','business',h,'POST','fixture-wav');assert.equal(sep.status,200);
 assert.equal((await render('business')).status,200);
 assert.equal((await render('owner')).status,200);
 f.raw.prepare('UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id=?').run('business');
 assert.equal((await render('business')).status,403);
});

test('Worker browser-only entry requires no engine, denies all audio routes and retains only minimal usage', async t=>{
 const f=await fixture(t),{default:worker}=await import('../cloudflare/artists-api-entry.mjs');
 const env={...f.env,STEMS_MODE:'browser',STEMS_ENGINE_KEY:undefined,STEMS_ENGINE:undefined};
 const doReq=(path,who,headers,method,body)=>worker.fetch(f.req(path,who,headers,method,body),env);
 const page=await doReq('/estudio/stems/','business');
 assert.equal(page.status,200);
 assert.match(page.headers.get('Content-Security-Policy'),/script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;/);
 assert.equal(page.headers.get('Cross-Origin-Opener-Policy'),'same-origin');
 assert.equal(page.headers.get('Cross-Origin-Embedder-Policy'),'require-corp');
 for(const [name,type] of [['local-mode.js','text/javascript; charset=utf-8'],['local-separation-worker.js','text/javascript; charset=utf-8'],['local-encoding-lame.js','text/javascript; charset=utf-8'],['local-encoding-lame-source.tar.gz','application/gzip'],['open-source-notices.txt','text/plain; charset=utf-8'],['assets/local-model.json','application/json; charset=utf-8'],['assets/ort-wasm-simd-threaded.wasm','application/wasm'],['assets/htdemucs-6s.onnx.part6','application/octet-stream']]){
  const asset=await doReq('/estudio/stems/'+name,'business');
  assert.equal(asset.status,200,name);
  assert.equal(asset.headers.get('Content-Type'),type,name);
  assert.equal(asset.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
  assert.equal((await doReq('/estudio/stems/'+name,'visitor')).status,403);
 }
 assert.equal((await doReq('/estudio/stems/assets/htdemucs-6s.onnx.part7','business')).status,404);
 assert.equal((await doReq('/estudio/stems/assets/uploads/test.wav','business')).status,404);
 assert.equal((await doReq('/estudio/stems/gate.js','business')).status,200);
 assert.equal((await doReq('/estudio/stems/','pro')).status,403);
 assert.equal((await doReq('/estudio/stems/','owner')).status,200);
 assert.equal((await doReq('/estudio/stems/','owner-no-enrol')).status,403);
 const status=async who=>(await doReq('/api/stems/status',who)).json();
 assert.deepEqual(await status('business'),{ok:true,plan:'PRO_BUSINESS',remaining:5,limit:5,endsAt:(await status('business')).endsAt,unlimited:false,mode:'browser'});
 assert.equal((await status('owner')).unlimited,true);
 const id=randomUUID();
 const op={'X-Studio-Operation':id,'Content-Type':'audio/wav'};
 assert.equal((await doReq('/api/stems/use','business',op,'POST','purported WAV')).status,400);
 assert.equal((await doReq('/api/stems/use','business',op,'POST')).status,200);
 assert.equal((await doReq('/api/stems/use','business',op,'POST')).status,200);
 const many=await Promise.all(Array.from({length:10},()=>doReq('/api/stems/use','business',{'X-Studio-Operation':randomUUID()},'POST')));
 assert.equal(many.filter(r=>r.status===200).length,4);
 assert.equal(many.filter(r=>r.status===429).length,6);
 const key='abcdefghijklmnopqrstuvwxyzABCDEF';
 for(const [path,method] of [['separate','POST'],['mp3','POST'],['result/'+key+'?index=0&start=0&end=48000','GET'],
  ['result/'+key+'/release','POST'],['zip/start','POST'],['zip/part','POST'],['zip/finish','POST'],['zip/cancel','POST'],['zip/download/'+key+'?op='+id,'GET'],['unknown','GET']]) {
  const request=f.req('/api/stems/'+path,'owner',op,method,method==='POST'?'purported WAV':undefined);
  assert.equal((await worker.fetch(request,{...env,STEMS_ENGINE:f.env.STEMS_ENGINE,STEMS_ENGINE_KEY:f.env.STEMS_ENGINE_KEY})).status,404,path);
  assert.equal(request.bodyUsed,false,path);
 }
 assert.equal(f.calls(),0);
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_use_receipts').get().n,0);
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_separation_runs').get().n,0);
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_browser_receipts').get().n,5);
 assert.deepEqual(f.raw.prepare("select name from pragma_table_info('stems_browser_receipts') order by cid").all().map(row=>row.name),['account_id','operation_id','period_start']);
 assert.equal((await worker.fetch(f.req('/api/stems/status','business'),{...f.env,STEMS_MODE:undefined})).status,503);
 f.raw.prepare('UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id=?').run('business');
 assert.equal((await doReq('/api/stems/use','business',op,'POST')).status,403);
});

test('browser ledger rejects month-boundary replay and retires older opaque receipts only',async t=>{
 const {DB,raw}=await fixture(t),op=randomUUID();
 const use=(now,id=op)=>accountStemsAllowance(DB,'business',{now,mode:'use',operationId:id,browserOnly:true});
 const jan=Date.UTC(2027,0,1),feb=Date.UTC(2027,1,1),mar=Date.UTC(2027,2,1);
 assert.equal((await use(jan)).remaining,4);
 assert.equal((await use(feb)).error,'operation_expired');
 assert.equal((await use(feb,randomUUID())).remaining,4);
 assert.equal(raw.prepare('SELECT count(*) n FROM stems_browser_receipts').get().n,2);
 assert.equal((await use(mar,randomUUID())).remaining,4);
 assert.equal(raw.prepare('SELECT count(*) n FROM stems_browser_receipts').get().n,2);
 assert.equal(raw.prepare('SELECT count(*) n FROM stems_browser_receipts WHERE period_start=?').get(jan).n,0);
});

test('browser-only mode can reuse already-protected studio assets without exposing package URLs',async t=>{
 const f=await fixture(t),{default:worker}=await import('../cloudflare/artists-api-entry.mjs');
 let calls=[];const env={...f.env,STEMS_MODE:'browser',STEMS_ASSETS:undefined,
  STUDIO_MEDIA_ASSETS:{fetch:async r=>{calls.push(new URL(r.url).pathname);return new Response('asset');}}};
 assert.equal((await worker.fetch(f.req('/estudio/stems/','business'),env)).status,200);
 assert.deepEqual(calls,['/__stems_package/index.html']);
 assert.equal((await worker.fetch(f.req('/__stems_package/index.html','business'),env)).status,404);
 assert.equal((await worker.fetch(f.req('/estudio/stems/assets/local-model.json','visitor'),env)).status,403);
 assert.equal(calls.length,1);
});


test('production pilot keeps real visitors and paid non-pilot accounts out without changing entitlements', async t=>{
 const f=await fixture(t),{default:worker}=await import('../cloudflare/artists-api-entry.mjs');
 const env={...f.env,STEMS_MODE:'browser',STEMS_ENGINE_KEY:undefined,STEMS_ENGINE:undefined,STEMS_PILOT_ONLY:'true'};
 const r=(path,who,extra,method,body)=>worker.fetch(f.req(path,who,extra,method,body),env);
 assert.equal((await r('/estudio/stems/','owner')).status,200);
 assert.equal((await r('/api/stems/status','owner')).status,200);
 assert.equal((await r('/estudio/stems/','business')).status,503);
 assert.equal((await r('/estudio/stems/open-source-notices.txt','business')).status,503);
 assert.equal((await r('/api/stems/use','business',{'X-Studio-Operation':randomUUID()},'POST')).status,503);
 assert.equal((await r('/estudio/stems/',null)).status,401);
 env.STEMS_PILOT_ACCOUNT_ID='visitor';
 assert.equal((await r('/estudio/stems/','visitor')).status,403);
 env.STEMS_PILOT_ACCOUNT_ID='business';
 assert.equal((await (await r('/api/stems/status','business')).json()).remaining,5);
 f.raw.prepare('UPDATE paid_subscription_entitlements SET revoked_at=1 WHERE account_id=?').run('business');
 assert.equal((await r('/api/stems/status','business')).status,403);
 assert.notEqual((await r('/estudio/stems/','owner-no-mfa')).status,200);
});


test('a paid Pro Business account with an active ambassador grant cannot enter, fetch assets or spend quota', async t=>{
 const f=await fixture(t),{default:worker}=await import('../cloudflare/artists-api-entry.mjs');
 const env={...f.env,STEMS_MODE:'browser',STEMS_ENGINE_KEY:undefined,STEMS_ENGINE:undefined,AMBASSADOR_ENABLED:'false'};
 const r=(path,who,extra,method,body)=>worker.fetch(f.req(path,who,extra,method,body),env);
 f.raw.prepare("INSERT INTO ambassador_invites VALUES('invite',NULL,'business',1)").run();
 f.raw.prepare("INSERT INTO ambassador_grants VALUES('business','invite',NULL)").run();
 assert.equal((await r('/estudio/stems/','business')).status,403);
 assert.equal((await r('/estudio/stems/assets/local-model.json','business')).status,403);
 assert.equal((await r('/api/stems/status','business')).status,403);
 assert.equal((await r('/api/stems/use','business',{'X-Studio-Operation':randomUUID()},'POST')).status,403);
 assert.equal(f.raw.prepare('SELECT count(*) n FROM stems_browser_receipts').get().n,0);
 assert.equal((await r('/estudio/stems/','owner')).status,200);
 f.raw.prepare("UPDATE ambassador_grants SET revoked_at=1 WHERE account_id='business'").run();
 assert.equal((await r('/api/stems/status','business')).status,200);
});

test('one redeemed invitation grants only the ordinary studio allowance', async t=>{
 const f=await fixture(t),{raw,req,env}=f;
 raw.exec(readFileSync(new URL('../cloudflare/studio-media/allowance.sql',import.meta.url),'utf8'));
 raw.exec(`INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES('spoof',1,NULL,NULL);
  INSERT INTO ambassador_invites VALUES('selected',NULL,NULL,NULL);
  INSERT INTO ambassador_invites VALUES('other',NULL,'pro',1);
  INSERT INTO ambassador_grants VALUES('spoof','selected',NULL),('pro','other',NULL);
  INSERT INTO ambassador_studio_exceptions VALUES('selected',1,NULL);`);
 const three=async who=>Promise.all([
  studioMedia(req('/estudio/raio-x/',who),env),
  studioMedia(req('/estudio/label/',who),env),
  f.api('/estudio/stems/',who),
 ]).then(res=>res.map(r=>r.status));
 assert.deepEqual(await three('spoof'),[403,403,403]);
 raw.exec("UPDATE ambassador_invites SET redeemed_by='spoof',redeemed_at=1 WHERE id='selected'");
 assert.deepEqual(await three('spoof'),[200,200,200]);
 assert.deepEqual(await three('pro'),[403,403,403]);
 assert.deepEqual(await three('business'),[200,200,200]);
 assert.equal((await f.api('/administracao/painel-audio/','spoof')).status,403);
 assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM paid_subscription_entitlements WHERE account_id='spoof'").get().n,0);
 const consume=(studio)=>studioMedia(req('/estudio/'+studio+'/acesso','spoof',{'X-Studio-Operation':randomUUID()},'POST'),env);
 for(let i=0;i<10;i++) assert.equal((await consume(i%2?'label':'raio-x')).status,200);
 assert.equal((await consume('label')).status,409);
 for(let i=0;i<5;i++) assert.equal((await f.use('spoof')).status,200);
 assert.equal((await f.use('spoof')).status,429);
 raw.exec("UPDATE ambassador_studio_exceptions SET revoked_at=2 WHERE invite_id='selected'");
 assert.deepEqual(await three('spoof'),[403,403,403]);
});
