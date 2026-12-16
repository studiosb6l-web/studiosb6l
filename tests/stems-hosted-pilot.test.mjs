import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {SESSION_COOKIE,createSessionToken} from '../cloudflare/session-tokens.mjs';
import {stemsTrialApi,stemsTrialAvailability} from '../cloudflare/stems/trial.mjs';
import processor,{normalizePilotWav} from '../cloudflare/stems/hosted-pilot-worker.mjs';

const trial=readFileSync(new URL('../cloudflare/migrations/029_stems_trial.sql',import.meta.url),'utf8');
const previews=readFileSync(new URL('../cloudflare/stems/hosted-pilot.sql',import.meta.url),'utf8');
function wav(frames=16000,peak=4000){
 const data=frames*2,b=new Uint8Array(44+data),v=new DataView(b.buffer),str=(i,s)=>b.set(new TextEncoder().encode(s),i);
 str(0,'RIFF');v.setUint32(4,data+36,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);
 v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,data,true);
 for(let i=0;i<frames;i++)v.setInt16(44+2*i,Math.round(peak*Math.sin(i*Math.PI/16)),true);
 return b;
}
const pcmMax=b=>{const d=new DataView(b.buffer,b.byteOffset,b.byteLength);let p=0;for(let i=44;i<b.length;i+=2)p=Math.max(p,Math.abs(d.getInt16(i,true)));return p;};
async function setup(){
 const raw=new DatabaseSync(':memory:');
 raw.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,role TEXT,verified INTEGER,mfa_verified INTEGER,disabled INTEGER,expires_at INTEGER);`);
 raw.exec(trial);raw.exec(previews);
 const db={prepare(sql){return{bind(...params){
  const args=params.map(p=>p instanceof ArrayBuffer?new Uint8Array(p):p);
  return{first:async()=>raw.prepare(sql).get(...args),run:async()=>({meta:{changes:raw.prepare(sql).run(...args).changes}})};
 }};},async batch(stmts){raw.exec('BEGIN');try{const result=[];for(const stmt of stmts)result.push(await stmt.run());raw.exec('COMMIT');return result;}catch(e){raw.exec('ROLLBACK');throw e;}}};
 const tokens=new Map(), people=Array.from({length:2},()=>randomUUID());
 for(const id of people){
  raw.prepare("INSERT INTO accounts VALUES(?,'visitor',1,0)").run(id);
  const a=await createSessionToken();
  raw.prepare("INSERT INTO sessions VALUES(?,?,'visitor',1,0,0,?)").run(a.hash,id,Date.now()+60_000);tokens.set(id,a.token);
 }
 const secret='fixture-example-key-not-for-production-2026', service={QA_DB:db,MESA_QA_PROCESSOR_ENABLED:'true',STEMS_TRIAL_ENGINE_KEY:secret};
 const gateway={DB:db,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},STEMS_TRIAL_ENABLED:'true',STEMS_TRIAL_ENGINE_KEY:secret,
  STEMS_TRIAL_HOSTED_SHORT_PILOT:'true',LOGIN_ENABLED:'true',STEMS_TRIAL_PUBLIC_ENABLED:'true',STEMS_TRIAL_ENGINE:{fetch:r=>processor.fetch(r,service)}};
 const req=(suffix,id=people[0],body)=>new Request(ACCOUNT_ORIGIN+'/api/stems/trial/'+suffix,
  {method:body===undefined?'GET':'POST',...(body===undefined?{}:{body,duplex:'half'}),
   headers:{'CF-Connecting-IP':'192.0.2.1',Origin:ACCOUNT_ORIGIN,Cookie:SESSION_COOKIE+'='+tokens.get(id),...(body===undefined?{}:{'Content-Type':'audio/wav'})}});
 return {raw,people,service,gateway,req,secret};
}
test('real WAV is processed via gateway and private service, privately replayed without any export',async()=>{
 const {raw,people,service,gateway,req}=await setup();
 const [first,other]=people,input=wav();
 const s=await stemsTrialApi(req('status'),gateway),state=await s.json();
 assert.equal(state.limits.seconds,2);assert.equal(state.limits.bytes,64044);
 assert.equal(state.limits.mode,'mastering_preview');assert.deepEqual(state.limits.pcm,{rate:16000,channels:1,bits:16});
 const start=await stemsTrialApi(req('process',first,input),gateway);assert.equal(start.status,200);
 const answer=await start.json();assert.equal(answer.trial_credits,0);assert.equal(answer.preview_handle,undefined);
 assert.equal((await stemsTrialApi(req('preview',other),gateway)).status,404);
 for(let i=0;i<2;i++){
  const p=await stemsTrialApi(req('preview'),gateway);assert.equal(p.status,200);
  assert.equal(p.headers.get('Cache-Control'),'private, no-store');assert.equal(p.headers.get('Content-Disposition'),'inline');
  const bytes=new Uint8Array(await p.arrayBuffer());assert.equal(bytes.length,input.length);
  assert.equal(pcmMax(input),4000);assert.equal(pcmMax(bytes),8000);assert.notDeepEqual(bytes,input);
 }
 assert.equal((await stemsTrialApi(req('process',first,input),gateway)).status,409);
 assert.equal((await stemsTrialApi(req('download'),gateway)).status,404);
 assert.equal((await processor.fetch(new Request('https://stems-trial.internal/v1/trial/download'),service)).status,404);
 assert.equal((await stemsTrialAvailability(new Request(ACCOUNT_ORIGIN+'/api/stems/trial/availability'),gateway,{visitorReady:true}).json()).available,false);
 raw.exec('UPDATE mesa_hosted_trial_previews SET expires_at=0');
 assert.equal((await stemsTrialApi(req('preview'),gateway)).status,404);
});
test('private service requires secret, own handle, exact WAV limits and operation content',async()=>{
 const {people,service,secret}=await setup(),[a,b]=people,op=randomUUID(),url='https://stems-trial.internal/v1/trial/';
 const run=(part,{id=a,key=secret,body}={})=>processor.fetch(new Request(url+part,
  {method:body?'POST':'GET',...(body?{body,duplex:'half'}:{}),headers:{'X-B6L-Trial-Key':key,'X-B6L-Account':id,
   ...(body?{'Content-Type':'audio/wav','X-B6L-Trial-Operation':op}:{})}}),service);
 assert.equal((await run('process',{key:'bad',body:wav()})).status,404);
 assert.equal((await run('process',{body:wav(32001)})).status,413);
 const broken=wav();new DataView(broken.buffer).setUint32(24,44100,true);
 assert.equal((await run('process',{body:broken})).status,400);
 const one=await (await run('process',{body:wav()})).json();
 const again=await (await run('process',{body:wav()})).json();
 assert.equal(one.preview_handle,again.preview_handle);
 assert.equal((await run('process',{body:wav(16000,4500)})).status,409);
 assert.equal((await run('preview/'+one.preview_handle,{id:b})).status,404);
 assert.equal((await run('preview/'+one.preview_handle)).status,200);
 assert.equal(pcmMax(normalizePilotWav(wav(16000,32000)).preview),29203);
});
