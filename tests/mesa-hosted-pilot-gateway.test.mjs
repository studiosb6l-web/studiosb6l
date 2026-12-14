import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {MESA_PILOT_ORIGIN as origin} from '../cloudflare/stems/hosted-pilot-email.mjs';
import gateway from '../cloudflare/stems/hosted-pilot-gateway.mjs';
import processor from '../cloudflare/stems/hosted-pilot-worker.mjs';
function database(){
 const sql=new DatabaseSync(':memory:');
 for(const p of ['001_sessions.sql','002_accounts.sql','003_account_onboarding.sql','004_account_email_verifications.sql','005_registration_email_budget.sql','006_payhip_admission.sql','013_visitor_accounts.sql','029_stems_trial.sql'])
   sql.exec(readFileSync(new URL('../cloudflare/migrations/'+p,import.meta.url),'utf8'));
 const DB={prepare(q){return{bind(...a){return{first:async()=>sql.prepare(q).get(...a),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...a).changes)}})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {DB,sql};
}
function sample(){
 const frames=16000,b=Buffer.alloc(44+frames*2);
 b.write('RIFF',0);b.writeUInt32LE(36+frames*2,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);
 b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*2,40);
 for(let i=0;i<frames;i++)b.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*330*i/16000)),44+i*2);
 return b;
}
test('Gateway requires invite, confirms email in fresh context and replays processor output without checkout', {timeout:30000}, async()=>{
 const {sql,DB}=database(),received=[];
 const invite=randomBytes(32).toString('base64url'),engineKey=randomBytes(32).toString('hex');
 for(const part of readFileSync(new URL('../cloudflare/stems/hosted-pilot.sql',import.meta.url),'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean))sql.exec(part);
 const limit={limit:async()=>({success:true})};
 const env={MESA_QA_ACCOUNT_DB:DB,MESA_QA_LIMIT:limit,MESA_QA_AUTH_LIMIT:limit,MESA_QA_PRIVATE:'true',
  MESA_QA_INVITE_HASH:createHash('sha256').update(invite).digest('hex'),MESA_QA_SESSION_KEY:randomBytes(32).toString('hex'),
  MESA_QA_EXPIRES_AT:String(Math.floor(Date.now()/1000)+3600),MESA_QA_EMAIL_READY:'true',
  MESA_QA_VERIFIED_RECIPIENT:'test@example.org',MESA_QA_SENDER:'mesa@example.org',
  MESA_QA_EMAIL:{send:async m=>received.push(m)},STEMS_TRIAL_ENGINE_KEY:engineKey,
  MESA_QA_PROCESSOR:{fetch:r=>processor.fetch(r,{QA_DB:DB,STEMS_TRIAL_ENGINE_KEY:engineKey,MESA_QA_PROCESSOR_ENABLED:'true'})},
  MESA_QA_ASSETS:{fetch:async r=>new Response(readFileSync(new URL('../cloudflare/stems/hosted-pilot-client'+new URL(r.url).pathname,import.meta.url)))}};
 const req=(path,body,cookie,contentType='application/json',site=origin)=>new Request(site+path,{method:body===undefined?'GET':'POST',
  headers:{...(cookie?{Cookie:cookie}:{}),'CF-Connecting-IP':'192.0.2.1',...(body===undefined?{}:{Origin:site,'Content-Type':contentType})},
  ...(body===undefined?{}:{body:contentType==='application/json'?JSON.stringify(body):body})});
 const send=(...a)=>gateway.fetch(req(...a),env);
 const gate=()=>send('/api/mesa-qa/unlock',invite,null,'text/plain');
 const registration={name:'Mesa Teste',email:'test@example.org',password:'only-a-test-password-2026',acceptTerms:true,role:'visitor',flow:'stems_trial',flow_lang:'pt'};
 try{
  assert.equal((await send('/api/stems/trial/status')).status,404);
  assert.match(await (await send('/conta/')).text(),/código privado/);
  const a=await gate();assert.equal(a.status,204);const c1=a.headers.get('Set-Cookie').split(';')[0];
  const loginPage=await send('/conta/?flow=stems_trial&lang=pt',undefined,c1);
  assert.match(await loginPage.text(),/Iniciar sessão/);
  assert.equal((await send('/api/auth/register',{...registration,email:'else@example.org'},c1)).status,403);
  assert.equal((await send('/api/auth/register',registration,c1)).status,202);
  assert.equal(received.length,1);
  const url=new URL(received[0].text.split('\n')[1]);assert.equal(url.origin,origin);
  const prompt=await send(url.pathname+url.search);assert.match(await prompt.text(),/código privado/);
  const b=await gate();const c2=b.headers.get('Set-Cookie').split(';')[0];assert.notEqual(c1,c2);
  assert.equal((await send('/api/auth/verify-email',{token:url.hash.slice(8)},c2)).status,200);
  const log=await send('/api/auth/login',{email:registration.email,password:registration.password},c2);assert.equal(log.status,200);
  const session=c2+'; '+log.headers.get('Set-Cookie').split(';')[0];
  const status='/api/stems/trial/status',process='/api/stems/trial/process',preview='/api/stems/trial/preview';
  assert.equal((await (await send(status,undefined,session)).json()).trial_credits,1);
  const wav=sample();
  env.MESA_QA_SUSPEND_NEW='true';
  assert.equal((await send('/api/auth/register',registration,c1)).status,503);
  assert.equal((await send(process,wav,session,'audio/wav')).status,503);
  assert.equal((await (await send(status,undefined,session)).json()).trial_credits,1);
  assert.equal((await send('/api/billing/stripe/checkout',{},session)).status,404);
  assert.equal(received.length,1);
  delete env.MESA_QA_SUSPEND_NEW;
  const processed=await send(process,wav,session,'audio/wav');assert.equal(processed.status,200,await processed.clone().text());
  env.MESA_QA_SUSPEND_NEW='true';
  const first=await send(preview,undefined,session);assert.equal(first.status,200);
  const play=Buffer.from(await first.arrayBuffer());assert.notDeepEqual(play,wav);
  assert.deepEqual(Buffer.from(await (await send(preview,undefined,session)).arrayBuffer()),play);
  assert.equal((await (await send(status,undefined,session)).json()).trial_credits,0);
  assert.equal((await send('/api/billing/stripe/checkout',{},session)).status,404);
  assert.equal((await send('/api/stems/trial/export',undefined,session)).status,404);
  const page=await send('/estudio/stems/teste/?lang=pt',undefined,session);
  assert.match(page.headers.get('X-Robots-Tag'),/noindex/);const html=await page.text();assert.match(html,/2 seconds/);assert.match(html,/PRO Business/);assert.doesNotMatch(html,/one-off purchase|trial-purchase|4,99/);
 }finally{sql.close();}
});
