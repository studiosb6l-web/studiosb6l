import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {stemsTrialApi,stemsTrialAvailability,reserveTrial,releaseTrial,finishTrial,parseTrialPcmHeader} from '../cloudflare/stems/trial.mjs';

const schema=readFileSync(new URL('../cloudflare/migrations/029_stems_trial.sql',import.meta.url),'utf8');
const wav=(rate=16000,channels=1,frames=160)=>{
 const size=frames*channels*2, b=new Uint8Array(size+44), v=new DataView(b.buffer), str=(i,s)=>b.set(new TextEncoder().encode(s),i);
 str(0,'RIFF');v.setUint32(4,size+36,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);
 v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,size,true);return b;
};
const path='/api/stems/trial/';
async function setup(){
 const raw=new DatabaseSync(':memory:');
 raw.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);
 INSERT INTO accounts VALUES('legacy','visitor',1,0);`);
 raw.exec(schema);
 const account=new Map();
 for(const [id,role,verified] of [['one','visitor',1],['two','visitor',1],['unverified','visitor',0],['professional','artist',1]]){
  raw.prepare('INSERT INTO accounts VALUES(?,?,?,0)').run(id,role,verified);
  const a=await createSessionToken();
  raw.prepare('INSERT INTO sessions VALUES(?,?,?,?,0,0,?)').run(a.hash,id,role,verified,Date.now()+60_000);
  account.set(id,a.token);
 }
 const db={prepare(sql){return {bind(...args){const s=raw.prepare(sql);return {first:async()=>s.get(...args),run:async()=>({meta:{changes:s.run(...args).changes}})};}};}};
 const env={DB:db,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_ENGINE_KEY:'x'.repeat(32)};
 const request=(suffix,id='one',body,extra={})=>new Request(ACCOUNT_ORIGIN+path+suffix,
  {method:body===undefined?'GET':'POST',...(body===undefined?{}:{body,duplex:'half'}),
   headers:{'CF-Connecting-IP':'192.0.2.1',Origin:ACCOUNT_ORIGIN,...(id?{Cookie:SESSION_COOKIE+'='+account.get(id)}:{}),...(body===undefined?{}:{'Content-Type':'audio/wav'}),...extra}});
 const response=(suffix,id,body,h)=>stemsTrialApi(request(suffix,id,body,h),env);
 return {raw,db,env,response};
}
test('D1 trigger is additive and reserves one lease, including expiry and stale lease rejection',async()=>{
 const {db,raw}=await setup(), now=Date.now();
 assert.deepEqual(raw.prepare('SELECT account_id FROM stems_trial_accounts ORDER BY account_id').all().map(row=>row.account_id),['one','two','unverified']);
 assert.equal(await reserveTrial(db,'unverified',now),null);
 const [first,second]=await Promise.all([reserveTrial(db,'one',now),reserveTrial(db,'one',now)]);
 assert.equal(Boolean(first)+Boolean(second),1);const lease=first||second;
 const renewed=await reserveTrial(db,'one',now+900_001);
 assert.ok(renewed);assert.equal(await releaseTrial(db,'one',lease),false);
 assert.equal(await finishTrial(db,'one',lease,'x'.repeat(32),now+900_001),false);
 assert.equal(await finishTrial(db,'one',renewed,'x'.repeat(32),now+900_001),true);
 assert.equal(await reserveTrial(db,'one',now+900_002),null);
 assert.equal(raw.prepare("SELECT trial_credits FROM stems_trial_accounts WHERE account_id='one'").get().trial_credits,0);
});
test('HTTP session, origin, private service, retry, and repeat preview enforce actual credit',async()=>{
 const {env,response}=await setup();let calls=0,failFirst=true;const owned=new Map(), rendered=wav();
 let s=await response('status');assert.equal(s.status,200);assert.equal((await s.json()).enabled,false);
 assert.equal((await response('process','one',wav())).status,503);
 env.STEMS_TRIAL_ENGINE={fetch:async r=>{
  calls++;
  assert.equal(r.headers.get('X-B6L-Trial-Key'),env.STEMS_TRIAL_ENGINE_KEY);
  assert.equal(r.headers.get('Cookie'),null);
  const id=r.headers.get('X-B6L-Account');
  if(r.method==='GET'){
   const k=r.url.split('/').pop();return owned.get(k)===id?new Response(rendered,{headers:{'Content-Type':'audio/wav'}}):new Response(null,{status:404});
  }
  assert.match(r.headers.get('X-B6L-Trial-Operation'),/^[a-f0-9-]{36}$/);
  const bytes=new Uint8Array(await r.arrayBuffer()), meta=parseTrialPcmHeader(bytes);
  if(failFirst){failFirst=false;return new Response(null,{status:503});}
  const handle='testfixturepreview'.padEnd(32,'z');owned.set(handle,id);
  return Response.json({preview_handle:handle,input_bytes:bytes.length,duration_seconds:meta.seconds,preview_profile:'pcm16-mono-16000'});
 }};
 assert.equal((await response('process',null,wav())).status,401);
 assert.equal((await response('process','one',wav(),{Origin:'https://example.test'})).status,403);
 assert.equal((await response('process','unverified',wav())).status,401);
 assert.equal((await response('process','professional',wav())).status,403);
 assert.equal((await response('preview','one')).status,404);
 assert.equal((await response('process','one',wav().subarray(0,43))).status,400);
 assert.equal((await response('process','one',wav(),{'Content-Length':'50000001'})).status,413);
 assert.equal(calls,0);
 assert.equal((await response('process','one',wav())).status,422);
 s=await response('status');assert.equal((await s.json()).trial_credits,1);
 s=await response('process','one',wav());assert.equal(s.status,200);assert.equal((await s.json()).preview_url,path+'preview');
 s=await response('status');const status=await s.json();assert.ok(status.trial_used_at);assert.equal(status.trial_credits,0);
 assert.equal(status.preview_available,true);assert.equal(status.purchase.amount,null);assert.equal(status.purchase.sandbox,false);assert.equal(status.purchase.enabled,false);
 assert.equal((await response('process','one',wav())).status,409);
 assert.equal((await response('preview','two')).status,404);
 for(let i=0;i<2;i++){
  const p=await response('preview','one'); assert.equal(p.status,200);
  assert.equal(p.headers.get('Cache-Control'),'private, no-store');assert.equal((await p.arrayBuffer()).byteLength,rendered.length);
 }
 assert.equal(calls,4);
});
test('envelope rejects compressed WAV or high-resolution preview, accepts canonical audio at safe boundary',()=>{
 assert.equal(parseTrialPcmHeader(wav()).seconds,.01);
 assert.throws(()=>parseTrialPcmHeader(wav(48000,2),{preview:true}),/invalid_preview/);
 const tooLong=wav(); const d=new DataView(tooLong.buffer);const bytes=301*16000*2; d.setUint32(4,bytes+36,true);d.setUint32(40,bytes,true);
 assert.throws(()=>parseTrialPcmHeader(tooLong),/limit_exceeded/);
 d.setUint16(20,3,true);assert.throws(()=>parseTrialPcmHeader(tooLong),/invalid_wav/);
});

test('homepage sees anonymous availability only after the public switch and real binding are present',async()=>{
 const {env}=await setup();env.LOGIN_ENABLED='true';
 const r=(o='https://www.studiosb6l.com',method='GET')=>new Request(ACCOUNT_ORIGIN+path+'availability',{method,headers:{Origin:o}});
 assert.equal((await stemsTrialAvailability(r(),env,{visitorReady:true}).json()).available,false);
 env.STEMS_TRIAL_PUBLIC_ENABLED='true';
 assert.equal((await stemsTrialAvailability(r(),env,{visitorReady:true}).json()).available,false);
 env.STEMS_TRIAL_ENGINE={fetch(){throw Error('must not fetch');}};
 assert.equal((await stemsTrialAvailability(r(),env).json()).available,false);
 const ready=stemsTrialAvailability(r(),env,{visitorReady:true});
 assert.equal(ready.headers.get('Access-Control-Allow-Origin'),'https://www.studiosb6l.com');
 assert.deepEqual(await ready.json(),{available:true});
 assert.equal(stemsTrialAvailability(r('https://example.test'),env,{visitorReady:true}).status,403);
 assert.equal(stemsTrialAvailability(r(undefined,'POST'),env,{visitorReady:true}).status,405);
});
