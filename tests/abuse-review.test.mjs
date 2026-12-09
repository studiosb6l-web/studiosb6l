import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from '../cloudflare/artists-api-entry.mjs';
import {ABUSE_REVIEW_PATH as path} from '../cloudflare/abuse-review.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const cases={reference:'pi_testExample123',classification:'refund_request',decision:'pending'};
test('private review route gates on flag, verified admin and trusted origin and records only structured case data',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const name of ['001_sessions.sql','002_accounts.sql','016_abuse_review_cases.sql'])sql.exec(readFileSync('cloudflare/migrations/'+name,'utf8'));
 for(const [letter,role,mfa] of [['a','owner',1],['b','artist',0],['c','owner',0]]){
  sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run(letter,letter+'@example.invalid',role,'not-a-password',1,0,Date.now());
  sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(letter.repeat(43)).digest('hex'),letter,role,1,mfa,0,Date.now()+60000);
 }
 const wrap=(q,args=[])=>({bind(...values){return wrap(q,values);},first:async()=>sql.prepare(q).get(...args)||null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args)});
 function req(letter,body,{host=origin,route=path,env={}}={}){
  return worker.fetch(new Request(origin+route,{method:body?'POST':'GET',headers:{...(letter?{Cookie:'__Host-b6l_session='+letter.repeat(43)}:{}),...(body?{Origin:host}:{})},...(body?{body:new URLSearchParams(body)}:{})}),{DB:{prepare:q=>wrap(q)},ABUSE_REVIEW_ENABLED:'true',...env});
 }
 assert.match(await (await req(null,null,{route:'/administracao/'})).text(),/Revisão de casos/);
 assert.doesNotMatch(await (await req(null,null,{route:'/administracao/',env:{ABUSE_REVIEW_ENABLED:'false'}})).text(),/Revisão de casos/);
 for(const id of [null,'b','c']){
  assert.equal((await req(id)).status,403);
  assert.equal((await req(id,cases)).status,403);
 }
 assert.equal((await req('a',cases,{host:'https://example.invalid'})).status,403);
 assert.equal((await req('a',cases,{env:{ABUSE_REVIEW_ENABLED:'false'}})).status,404);
 assert.equal((await req('a',cases,{env:{PREVIEW_ISOLATED:'true'}})).status,503);
 assert.equal((await req('a',cases,{env:{STOP_SERVICE:'true'}})).status,503);
 for(const invalid of [{reference:'mail@example.invalid'},{reference:'192.0.2.1'},{reference:'34911112222'},{note:'sensitive'},{decision:'suspend'}]) assert.equal((await req('a',{...cases,...invalid})).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM abuse_review_cases').get().n,0);
 const posted=await req('a',cases);
 assert.equal(posted.status,303);
 assert.equal(posted.headers.get('Location'),path);
 assert.equal((await req('a',cases)).status,303);
 for(const classification of ['confirmed_refund','dispute','suspected_abuse']) assert.equal((await req('a',{...cases,classification})).status,303);
 assert.equal(sql.prepare('SELECT count(*) n FROM abuse_review_cases').get().n,4);
 const page=await req('a');
 assert.equal(page.headers.get('Cache-Control'),'no-store');
 assert.match(page.headers.get('X-Robots-Tag'),/noindex/);
 const html=await page.text();
 assert.match(html,/pi_testExample123/);
 assert.doesNotMatch(html,/@example\.invalid|not-a-password/);
 assert.equal(sql.prepare('SELECT count(*) n FROM accounts WHERE disabled=1').get().n,0);
 sql.prepare("UPDATE accounts SET disabled=1 WHERE id='a'").run();
 assert.equal((await req('a')).status,403);
 assert.equal((await req('a',cases)).status,403);
});
