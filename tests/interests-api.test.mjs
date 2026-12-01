import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from '../cloudflare/artists-api-entry.mjs';
import {validateInterestPreferences} from '../cloudflare/interest-preferences.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const token='a'.repeat(43),other='b'.repeat(43),owner='c'.repeat(43);
const fixture=()=>({topics:['Ópera','opera'],countries:['Portugal'],languages:['pt','en'],opportunityTypes:['Auditions'],researchConsent:true,learningConsent:true,notifications:true,frequency:'weekly',emailConsent:false,pushConsent:false});
function setup(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['001_sessions.sql','002_accounts.sql','012_interest_preferences.sql'])sql.exec(readFileSync('cloudflare/migrations/'+name,'utf8'));
 for(const [id,t,role]of [['a',token,'artist'],['b',other,'student'],['owner',owner,'owner']]){
  sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run(id,id+'@invalid.example',role,'not-a-password',1,0,Date.now());
  sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(t).digest('hex'),id,role,1,0,0,Date.now()+600000);
 }
 const wrap=(query,args=[])=>({bind(...v){return wrap(query,v);},first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(query).run(...args).changes)}})});
 const DB={prepare:q=>wrap(q),batch:async statements=>{sql.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,env:{DB,INTERESTS_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}}};
}
function req(path='/api/interests/me',method='GET',body,t=token,requestOrigin=origin){return new Request(origin+path,{method,headers:{...(requestOrigin?{Origin:requestOrigin}:{}),'CF-Connecting-IP':'192.0.2.1',...(t?{Cookie:'__Host-b6l_session='+t}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});}
test('authenticated preferences persist privately and deletion removes feedback in real SQL',async()=>{
 const {env,sql}=setup();
 assert.equal((await worker.fetch(req(undefined,'POST',fixture()),env)).status,200);
 const saved=await(await worker.fetch(req(),env)).json();assert.deepEqual(saved.preferences.countries,['Portugal']);assert.equal(saved.deliveryStatus,'not_connected');
 const b=await(await worker.fetch(req(undefined,'GET',undefined,other),env)).json();assert.deepEqual(b.preferences.topics,[]);
 assert.equal((await worker.fetch(req('/api/interests/feedback','POST',{topic:'Ópera',feedback:'relevant'}),env)).status,200);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_learning').get().n,1);
 assert.equal((await worker.fetch(req(undefined,'DELETE'),env)).status,200);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_learning').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_preferences').get().n,0);
});
test('research consent never substitutes for learning consent, revocation clears existing weights',async()=>{
 const {env,sql}=setup();
 await worker.fetch(req(undefined,'POST',fixture()),env);
 await worker.fetch(req('/api/interests/feedback','POST',{topic:'Ópera',feedback:'relevant'}),env);
 await worker.fetch(req(undefined,'POST',{...fixture(),learningConsent:false}),env);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_learning').get().n,0);
 assert.equal((await worker.fetch(req('/api/interests/feedback','POST',{topic:'Ópera',feedback:'relevant'}),env)).status,409);
 assert.equal((await worker.fetch(req('/api/interests/feedback','POST',{topic:'unknown',feedback:'relevant'}),env)).status,409);
 const p=validateInterestPreferences({...fixture(),researchConsent:false,emailConsent:true,pushConsent:true});
 for(const key of ['learningConsent','notifications','emailConsent','pushConsent'])assert.equal(p[key],false);
});
test('anonymous, foreign-origin, invalid session and owner without MFA cannot access private interests',async()=>{
 const {env}=setup();
 for(const path of ['/api/interests/me','/interests/']){
  assert.equal((await worker.fetch(req(path,'GET',undefined,null),env)).status,401);
  assert.equal((await worker.fetch(req(path,'GET',undefined,owner),env)).status,401);
 }
 assert.equal((await worker.fetch(req(undefined,'POST',fixture(),token,'https://evil.example'),env)).status,403);
 assert.equal((await worker.fetch(req(undefined,'DELETE',undefined,token,null),env)).status,403);
});
test('bounded input, feature gates, STOP, missing limiter and mutation budget fail closed',async()=>{
 const {env,sql}=setup();
 assert.equal((await worker.fetch(req(),{...env,INTERESTS_ENABLED:'false'})).status,503);
 assert.equal((await worker.fetch(req(),{...env,STOP_SERVICE:'true'})).status,503);
 assert.equal((await worker.fetch(req(),{...env,AUTH_RATE_LIMIT:undefined})).status,503);
 for(const patch of [{topics:Array(31).fill('a')},{topics:['<script>']},{countries:Array(31).fill('PT')},{learningConsent:'yes'},{frequency:'instant'}])assert.equal((await worker.fetch(req(undefined,'POST',{...fixture(),...patch}),env)).status,400);
 assert.equal((await worker.fetch(req(undefined,'POST',{...fixture(),topics:['a'.repeat(21000)]}),env)).status,400);
 sql.prepare('INSERT INTO interest_write_budget VALUES(?,100)').run(new Date().toISOString().slice(0,10));
 assert.equal((await worker.fetch(req(undefined,'POST',fixture()),env)).status,429);
 assert.equal((await worker.fetch(req(),env)).status,200);
});
test('all supported account roles use private interests; client account IDs cannot redirect writes',async()=>{
 const {env,sql}=setup();
 for(const role of ['artist','producer','promoter','venue','company','student']){
  sql.prepare('UPDATE sessions SET role=? WHERE user_id=?').run(role,'a');
  assert.equal((await worker.fetch(req(undefined,'POST',{...fixture(),accountId:'b'}),env)).status,200);
 }
 assert.equal(sql.prepare("SELECT count(*) n FROM account_interest_preferences WHERE account_id='b'").get().n,0);
 // VISITOR is recognized by authorization, but existing account/session DDL still
 // excludes it. Its migration and registration journey remain a rollout dependency.
});
test('ten language versions are responsive, private, and have a matching script CSP',async()=>{
 const {env}=setup();
 for(const lang of ['en','pt','es','fr','de','ja','zh','ar','ru','uk']){
  const r=await worker.fetch(req('/interests/?lang='+lang),env),html=await r.text();assert.equal(r.status,200);assert.ok(html.includes('lang="'+lang+'"'));assert.match(html,/name="viewport"/);assert.match(html,/noindex,nofollow/);
  const script=html.split('<script>')[1].split('</script>')[0];new Function(script);
  const hash=createHash('sha256').update(script).digest('base64');assert.ok(r.headers.get('Content-Security-Policy').includes(hash));assert.equal(r.headers.get('Cache-Control'),'no-store');
 }
});

test('portal submits each newline-separated preference as an individual item',async()=>{
 const {interestsPortal}=await import('../cloudflare/interests-portal.mjs');
 const {default:vm}=await import('node:vm');
 const html=await interestsPortal(new Request(origin+'/interests/')).text(),script=html.split('<script>')[1].split('</script>')[0];
 const nodes=new Map(),calls=[];
 for(const id of ['preferences','status','topics','countries','languages','opportunityTypes','researchConsent','learningConsent','notifications','emailConsent','pushConsent','frequency','erase','language'])nodes.set(id,{value:'',checked:false,handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},querySelectorAll(){return [];}});
 vm.runInNewContext(script,{document:{getElementById:id=>nodes.get(id)},location:{},fetch:async(_url,options)=>{calls.push(options);return {ok:true,json:async()=>({success:true,preferences:options.body?JSON.parse(options.body):fixture()})};}});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.get('topics').value,'Ópera\nopera');
 nodes.get('topics').value='Opera\nPiano';
 await nodes.get('preferences').handlers.submit({preventDefault(){}});
 assert.deepEqual(JSON.parse(calls.at(-1).body).topics,['Opera','Piano']);
});

test('changing frequency retains authorized feedback, removing a topic purges its weight',async()=>{
 const {env,sql}=setup();
 await worker.fetch(req(undefined,'POST',fixture()),env);
 await worker.fetch(req('/api/interests/feedback','POST',{topic:'Ópera',feedback:'relevant'}),env);
 await worker.fetch(req(undefined,'POST',{...fixture(),frequency:'daily'}),env);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_learning').get().n,1);
 await worker.fetch(req(undefined,'POST',{...fixture(),topics:['Piano']}),env);
 assert.equal(sql.prepare('SELECT count(*) n FROM account_interest_learning').get().n,0);
});
test('private news delivery uses authenticated interests and never exposes another account or sends email',async()=>{
 const {env}=setup();env.INTEREST_NEWS_ENABLED='true';const saved=await worker.fetch(req(undefined,'POST',{...fixture(),topics:['Opera'],countries:[],languages:['en'],opportunityTypes:[]}),env);assert.equal(saved.status,200);
 const original=globalThis.fetch;let requests=0;
 try{globalThis.fetch=async url=>{requests++;assert.equal(url,'https://www.studiosb6l.com/assets/music-news.json');return Response.json({updated:new Date().toISOString(),items:[{title:'Opera news fixture',source:'Fixture publisher',url:'https://news.google.com/rss/articles/fixture',published:new Date().toISOString(),categories:['opera']}]});};
  const d=await(await worker.fetch(req('/api/interests/feed'),env)).json();assert.equal(d.items.length,1);assert.equal(d.delivery,'in_app_on_request');assert.equal(d.emailDelivery,false);assert.equal(d.pushDelivery,false);
  const otherAccount=await(await worker.fetch(req('/api/interests/feed','GET',undefined,other),env)).json();assert.equal(otherAccount.items.length,0);assert.equal(requests,1);
  assert.equal((await worker.fetch(req('/api/interests/feed','GET',undefined,null),env)).status,401);
  assert.equal((await worker.fetch(req('/api/interests/feed'),{...env,INTEREST_NEWS_ENABLED:'false'})).status,503);
  await worker.fetch(req(undefined,'DELETE'),env);assert.equal((await(await worker.fetch(req('/api/interests/feed'),env)).json()).items.length,0);assert.equal(requests,1);
 }finally{globalThis.fetch=original;}
});
test('interests link survives professional guidance replacement and visitor role display',async()=>{
 const env={LOGIN_ENABLED:'true',DB:{},AUTH_RATE_LIMIT:{limit:async()=>({success:true})},INTERESTS_ENABLED:'true',PROFESSIONAL_PROFILES_ENABLED:'true'};
 const h=await(await worker.fetch(new Request(origin+'/conta/'),env)).text();assert.match(h,/href="\/interests\/"/);assert.match(h,/id="professional-steps"/);
});
test('news portal remains private, translated and protected by its exact script hash',async()=>{
 const {env}=setup();env.INTEREST_NEWS_ENABLED='true';
 for(const lang of ['en','pt','es','fr','de','ja','zh','ar','ru','uk']){
  const response=await worker.fetch(req('/interests/?lang='+lang),env),html=await response.text();
  assert.equal(response.status,200);assert.match(html,/id="news-items"/);assert.match(html,/noindex,nofollow/);
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];assert.ok(response.headers.get('Content-Security-Policy').includes(createHash('sha256').update(script).digest('base64')));
  const {Script}=await import('node:vm');new Script(script);
 }
});
test('verified free VISITOR can save private interests without professional privileges',async()=>{
 const {env,sql}=setup();sql.exec('BEGIN');sql.exec(readFileSync('cloudflare/migrations/013_visitor_accounts.sql','utf8'));sql.exec('COMMIT');
 const t='d'.repeat(43);sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('free','free@invalid.example','visitor','not-a-password',1,0,Date.now());sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(t).digest('hex'),'free','visitor',1,0,0,Date.now()+600000);
 assert.equal((await worker.fetch(req('/api/interests/me','POST',{...fixture(),countries:[],languages:['en'],opportunityTypes:[]},t),env)).status,200);
 const data=await(await worker.fetch(req('/api/interests/me','GET',undefined,t),env)).json();assert.deepEqual(data.preferences.topics,['Ópera','opera']);
});
