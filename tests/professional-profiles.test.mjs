import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import worker from '../cloudflare/artists-api-entry.mjs';import {validateProfile,SECTORS} from '../cloudflare/professional-profile-schema.mjs';import {effectiveProfilePlan,matchProfessionalProfiles} from '../cloudflare/professional-profile-matching.mjs';import {professionalProfilePortal} from '../cloudflare/professional-profile-portal.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';const token='a'.repeat(43),ownerToken='b'.repeat(43);
function fixture(kind='musician',patch={}){return{kind,name:'Artista de teste',country:'Portugal',city:'Lisboa',bio:'Apresentação profissional para testes sem dados pessoais.',photoUrl:'https://example.com/photo.jpg',website:'https://example.com/',services:['performance'],seeking:['mixing'],workMode:'both',available:true,publishConsent:true,matchingConsent:true,showcaseConsent:SECTORS[kind].person,photoRights:true,details:Object.fromEntries(SECTORS[kind].fields.map(f=>[f.id,f.type==='list'?['Piano']:'Informação profissional'])),...patch};}
function setup(){const sql=new DatabaseSync(':memory:');for(const file of ['001_sessions.sql','002_accounts.sql','009_professional_profiles.sql','010_verified_professional_opportunities.sql','011_master_professional_entitlements.sql'])sql.exec(readFileSync('cloudflare/migrations/'+file,'utf8'));const now=Date.now();for(const[id,role,t,mfa]of [['user1','artist',token,0],['owner1','owner',ownerToken,1]]){sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run(id,id+'@invalid.example',role,'not-a-password',1,0,now);sql.prepare('INSERT INTO sessions(token_hash,user_id,role,verified,mfa_verified,disabled,expires_at) VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(t).digest('hex'),id,role,1,mfa,0,now+600000);}
 const wrap=(q,args=[])=>({bind(...values){return wrap(q,values);},first:async()=>sql.prepare(q).get(...args)||null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})});
 const DB={prepare:q=>wrap(q),batch:async(stmts)=>{sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};return{sql,env:{DB,PROFESSIONAL_PROFILES_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}}};}
function req(path,body,auth=token){return new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',...(auth?{Cookie:'__Host-b6l_session='+auth}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});}
test('all supported sectors have different field sets and enforce their own required data',()=>{assert.equal(Object.keys(SECTORS).length,21);for(const kind of ['conductor','dancer','choreographer','director','actor','orchestra','dance_school'])assert.ok(Object.hasOwn(SECTORS,kind));for(const kind of Object.keys(SECTORS)){const f=fixture(kind);assert.ok(validateProfile(f),kind);const first=SECTORS[kind].fields.find(x=>x.required);f.details[first.id]=first.type==='list'?[]:'';assert.equal(validateProfile(f),null,kind);}assert.notDeepEqual(SECTORS.teacher.fields,SECTORS.mastering.fields);assert.notDeepEqual(SECTORS.school.fields,SECTORS.musician.fields);});
test('profile submission cannot promote roles, buy PRO, inject markup or use private image addresses',()=>{for(const patch of [{kind:'__proto__'},{plan:'pro'},{approved:true},{accountId:'other'},{name:'<script>'},{photoUrl:'http://example.com/x.jpg'},{photoUrl:'https://127.0.0.1/a'},{photoRights:false}])assert.equal(validateProfile(fixture('musician',patch)),null);assert.equal(validateProfile(fixture('school',{showcaseConsent:true})),null);});
test('automatic publication follows consent and feeds only eligible photos into the showcase',async()=>{const{sql,env}=setup();const saved=await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env);assert.equal(saved.status,200);const d=await saved.json();assert.equal(d.published,true);assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,1);const feed=await(await worker.fetch(req('/api/profiles/public?showcase=1',undefined,null),env)).json();assert.equal(feed.artists.length,1);assert.equal(feed.artists[0].approved,true);assert.equal(feed.artists[0].profileUrl,'/perfil/?id='+d.id);assert.equal(JSON.stringify(feed).includes('invalid.example'),false);const single=await worker.fetch(req('/api/profiles/public?id='+d.id,undefined,null),env);assert.equal(single.status,200);assert.equal(sql.prepare('SELECT decision FROM professional_review_log').get().decision,'auto-publish');});
test('private profiles remain unpublished and public consent withdrawal removes the snapshot',async()=>{const{sql,env}=setup();await worker.fetch(req('/api/profiles/me',{profile:fixture('musician',{publishConsent:false,showcaseConsent:false}),revision:0}),env);assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,0);assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:1}),env)).status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,1);await worker.fetch(req('/api/profiles/me',{profile:fixture('musician',{publishConsent:false,showcaseConsent:false}),revision:2}),env);assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,0);});
test('organizations publish their own profiles while the photo showcase remains for people and artistic groups',async()=>{const{env}=setup();assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture('conservatory'),revision:0}),env)).status,200);const all=await(await worker.fetch(req('/api/profiles/public',undefined,null),env)).json();assert.equal(all.profiles.length,1);assert.equal(all.artists.length,0);});
test('sessions and optimistic revisions stop anonymous, foreign-origin and stale edits',async()=>{const{env}=setup();assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0},null),env)).status,401);const foreign=new Request(req('/api/profiles/me',{profile:fixture(),revision:0}));foreign.headers.set('Origin','https://evil.test');assert.equal((await worker.fetch(foreign,env)).status,403);await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env);assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env)).status,409);});
test('only MFA-verified owner can moderate, suspended profiles cannot auto-republish, release restores submission',async()=>{const{env,sql}=setup();const{id}=await(await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env)).json();assert.equal((await worker.fetch(req('/api/profiles/admin/list'),env)).status,403);assert.equal((await worker.fetch(req('/api/profiles/admin/review',{id,revision:1,decision:'unpublish'},ownerToken),env)).status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,0);assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:2}),env)).status,403);assert.equal((await worker.fetch(req('/api/profiles/admin/review',{id,revision:2,decision:'release'},ownerToken),env)).status,200);assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:3}),env)).status,200);});
test('Free matching is service-based and local; verified PRO adds compatible remote international matches',()=>{const a={id:'a',...fixture('musician',{seeking:['mixing']})},b={id:'b',...fixture('audio_engineer',{country:'Spain',services:['mixing'],seeking:[]})};assert.equal(matchProfessionalProfiles(a,b),null);assert.ok(matchProfessionalProfiles(a,b,{plan:'pro'}));assert.equal(matchProfessionalProfiles(a,{...b,workMode:'onsite'},{plan:'pro'}),null);assert.equal(matchProfessionalProfiles(a,{...b,matchingConsent:false},{plan:'pro'}),null);assert.ok(matchProfessionalProfiles(a,{...b,country:'PT'}));});
test('teacher and conservatory matching requires compatible subjects',()=>{const a={id:'a',...fixture('conservatory',{services:[],seeking:['teaching'],details:{disciplines:['Piano'],courses:'Programa de piano'}})},b={id:'b',...fixture('teacher',{services:['teaching'],seeking:[],details:{instruments:['Violino'],levels:['Avançado']}})};assert.equal(matchProfessionalProfiles(a,b),null);assert.ok(matchProfessionalProfiles(a,{...b,details:{instruments:['Piano']}}));});
test('PRO comes only from current verified server entitlement; expired, revoked and future verification are Free',()=>{const now=Date.now(),pro={plan:'pro_monthly',provider_reference:'verified-fixture',verified_at:now-1000,expires_at:now+10000};assert.equal(effectiveProfilePlan(pro,now),'pro');for(const patch of [{verified_at:0},{expires_at:now-1},{revoked_at:now},{provider_reference:''},{verified_at:now+1}])assert.equal(effectiveProfilePlan({...pro,...patch},now),'free');assert.equal(effectiveProfilePlan(null),'free');});
test('server matching uses approved public snapshots and its own plan, never a query plan override',async()=>{const{sql,env}=setup();await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env);const n=Date.now(),p=fixture('audio_engineer',{country:'Spain',services:['mixing'],seeking:[]});sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('other','other@invalid.example','producer','x',1,0,n);const id=crypto.randomUUID();sql.prepare("INSERT INTO professional_profiles(id,account_id,kind,data,submission_id,updated_at,status) VALUES(?,?,?,?,?,?,'approved')").run(id,'other',p.kind,JSON.stringify(p),'nonce',n);sql.prepare('INSERT INTO professional_publications VALUES(?,?,?,?,?,?,?,?)').run(id,'other',JSON.stringify(p),1,1,1,'es',n);let result=await(await worker.fetch(req('/api/profiles/matches?plan=pro'),env)).json();assert.equal(result.plan,'free');assert.equal(result.items.length,0);sql.prepare('INSERT INTO professional_entitlements VALUES(?,?,?,?,?,NULL)').run('user1','pro_monthly','verified-fixture',n-1000,n+100000);result=await(await worker.fetch(req('/api/profiles/matches'),env)).json();assert.equal(result.plan,'pro');assert.equal(result.items.length,1);});
test('feature flag, STOP and quota budget stop operations rather than enabling costs',async()=>{const{env,sql}=setup();assert.equal((await worker.fetch(req('/api/profiles/me'),{...env,PROFESSIONAL_PROFILES_ENABLED:'false'})).status,503);assert.equal((await worker.fetch(req('/api/profiles/public',undefined,null),{...env,STOP_SERVICE:'true'})).status,503);sql.prepare('INSERT INTO professional_write_budget VALUES(?,100)').run(new Date().toISOString().slice(0,10));assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env)).status,429);});
test('profile editor is session-protected and its CSP matches generated script',async()=>{const{env}=setup();assert.equal((await worker.fetch(req('/perfis/editar/',undefined,null),env)).status,302);const response=await worker.fetch(req('/perfis/editar/'),env),html=await response.text();assert.equal(response.status,200);assert.match(html,/Técnico de masterização/);assert.match(html,/Conservatório/);assert.match(html,/Autorizo a publicação automática/);const script=html.split('<script>')[1].split('</script>')[0],hash=createHash('sha256').update(script).digest('base64');assert.ok(response.headers.get('Content-Security-Policy').includes(hash));});

test('opportunity endpoint enforces auth, opt-in, feature flag and all three server plans',async()=>{
 const {sql,env}=setup();env.PROFESSIONAL_OPPORTUNITIES_ENABLED='true';
 assert.equal((await worker.fetch(req('/api/profiles/opportunities',undefined,null),env)).status,401);
 assert.equal((await worker.fetch(req('/api/profiles/opportunities'),{...env,PROFESSIONAL_OPPORTUNITIES_ENABLED:'false'})).status,503);
 await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env);
 const now=Date.now(),foreign={id:'foreign',type:'offer',title:'International verified opportunity',sourceAuthorized:true,public:true,status:'verified',url:'https://example.com/offer',expiresAt:now+60000,sectors:['musician'],country:'ES',remote:true};
 sql.prepare('INSERT INTO verified_professional_opportunities VALUES(?,?,?)').run(foreign.id,JSON.stringify(foreign),foreign.expiresAt);
 let feed=await(await worker.fetch(req('/api/profiles/opportunities?plan=master_pro'),env)).json();assert.equal(feed.plan,'free');assert.equal(feed.items.length,0);
 sql.prepare('INSERT INTO professional_entitlements VALUES(?,?,?,?,?,NULL)').run('user1','pro_monthly','verified-fixture',now-1,now+60000);
 feed=await(await worker.fetch(req('/api/profiles/opportunities'),env)).json();assert.equal(feed.plan,'pro');assert.equal(feed.items.length,1);
 sql.prepare("UPDATE professional_entitlements SET plan='master_pro_monthly'").run();
 feed=await(await worker.fetch(req('/api/profiles/opportunities'),env)).json();assert.equal(feed.plan,'master_pro');assert.equal(feed.items.length,1);
 const page=await worker.fetch(req('/api/profiles/opportunities/page'),env);assert.equal(page.status,200);assert.match(await page.text(),/PRO BUSINESS/);
 sql.prepare('UPDATE professional_entitlements SET revoked_at=?').run(now);
 feed=await(await worker.fetch(req('/api/profiles/opportunities'),env)).json();assert.equal(feed.plan,'free');assert.equal(feed.items.length,0);
 await worker.fetch(req('/api/profiles/me',{profile:fixture('musician',{matchingConsent:false}),revision:1}),env);
 feed=await(await worker.fetch(req('/api/profiles/opportunities'),env)).json();assert.equal(feed.items.length,0);
 assert.equal((await worker.fetch(req('/api/profiles/opportunities'),{...env,STOP_SERVICE:'true'})).status,503);
});

test('only MFA admin ingests configured authorized sources; invalid origins and duplicate batches are rejected',async()=>{
 const {sql,env}=setup();env.PROFESSIONAL_OPPORTUNITIES_ENABLED='true';env.PROFESSIONAL_SOURCE_REGISTRY=JSON.stringify({approved:{authorized:true,allowedOrigins:['https://example.com']}});
 const record={id:'one',type:'request',public:true,status:'verified',title:'Vocalista procurado',url:'https://example.com/offer',expiresAt:Date.now()+60000,sectors:['singer'],services:['singing'],country:'PT'};
 const payload={sourceId:'approved',records:[record]};
 assert.equal((await worker.fetch(req('/api/profiles/admin/ingest',payload),env)).status,403);
 assert.equal((await worker.fetch(req('/api/profiles/admin/ingest',{...payload,sourceId:'unknown'},ownerToken),env)).status,403);
 assert.equal((await worker.fetch(req('/api/profiles/admin/ingest',{...payload,records:[{...record,url:'https://evil.example/x'}]},ownerToken),env)).status,400);
 assert.equal((await worker.fetch(req('/api/profiles/admin/ingest',{...payload,records:[record,record]},ownerToken),env)).status,400);
 let response=await worker.fetch(req('/api/profiles/admin/ingest',payload,ownerToken),env);assert.equal(response.status,200);assert.equal((await response.json()).imported,1);
 response=await worker.fetch(req('/api/profiles/admin/ingest',payload,ownerToken),env);assert.equal(response.status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM verified_professional_opportunities').get().n,1);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM professional_review_log WHERE decision='ingest:1'").get().n,2);
});


test('existing verified PRO access remains valid while revoked and expired profile entitlements stay free',async()=>{
 const {sql,env}=setup(),now=Date.now();
 sql.prepare('INSERT INTO professional_entitlements VALUES(?,?,?,?,?,NULL)').run('user1','pro_monthly','verified-fixture',now-1000,now+100000);
 const plan=async()=> (await(await worker.fetch(req('/api/profiles/me?plan=pro'),env)).json()).plan;
 assert.equal(await plan(),'pro');
 sql.prepare('UPDATE professional_entitlements SET revoked_at=?').run(now);assert.equal(await plan(),'free');
 sql.prepare('UPDATE professional_entitlements SET revoked_at=NULL,expires_at=?').run(now-1);assert.equal(await plan(),'free');
 sql.prepare('UPDATE professional_entitlements SET expires_at=?,verified_at=?').run(now+100000,now+50000);assert.equal(await plan(),'free');
});

test('professional portfolios save at most three canonical IDs and publish only with profile and rights consent',async()=>{
 const {env,sql}=setup();
 const profile=fixture('dancer',{videos:['https://www.youtube.com/watch?v=abcdefghijk','https://youtu.be/lmnopqrstuv','wxyz0123456'],videoRights:true});
 const response=await worker.fetch(req('/api/profiles/me',{profile,revision:0}),env);assert.equal(response.status,200);const saved=await response.json();
 const publicResult=await(await worker.fetch(req('/api/profiles/public?id='+saved.id,undefined,null),env)).json();assert.deepEqual(publicResult.profile.videos,['abcdefghijk','lmnopqrstuv','wxyz0123456']);
 const edit=await(await worker.fetch(req('/api/profiles/me'),env)).json();assert.deepEqual(edit.profile.videos,publicResult.profile.videos);
 const removed=fixture('dancer',{videos:[],videoRights:false});assert.equal((await worker.fetch(req('/api/profiles/me',{profile:removed,revision:1}),env)).status,200);
 const updated=await(await worker.fetch(req('/api/profiles/public?id='+saved.id,undefined,null),env)).json();assert.deepEqual(updated.profile.videos,[]);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_publications').get().n,1);
});
test('video publication rejects fourth, duplicates, arbitrary URLs, missing rights; every professional sector can publish videos',async()=>{
 const {env,sql}=setup();
 for(const patch of [{videos:['abcdefghijk','lmnopqrstuv','wxyz0123456','789ABCDEFGH'],videoRights:true},{videos:['abcdefghijk','https://youtu.be/abcdefghijk'],videoRights:true},{videos:['https://evil.test/abcdefghijk'],videoRights:true},{videos:['abcdefghijk'],videoRights:false},{videos:['abcdefghijk']},{videos:['abcdefghijk'],videoRights:'true'}]){
  assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture('dancer',patch),revision:0}),env)).status,400);
 }
 for(const kind of Object.keys(SECTORS))assert.ok(validateProfile(fixture(kind,{videos:['abcdefghijk'],videoRights:true})),kind);
 for(const kind of ['choreographer','dance_school'])assert.ok(validateProfile(fixture(kind,{videos:['abcdefghijk'],videoRights:true})));
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM professional_profiles').get().n,0);
});
test('dance portfolio follows privacy withdrawal and cannot be written by a VISITOR',async()=>{
 const {env,sql}=setup();const profile=fixture('dancer',{videos:['abcdefghijk'],videoRights:true});
 const saved=await(await worker.fetch(req('/api/profiles/me',{profile,revision:0}),env)).json();
 assert.equal((await worker.fetch(req('/api/profiles/me',{profile:{...profile,publishConsent:false,showcaseConsent:false},revision:1}),env)).status,200);
 assert.equal((await worker.fetch(req('/api/profiles/public?id='+saved.id,undefined,null),env)).status,404);
 const prepare=env.DB.prepare;env.DB.prepare=q=>q.startsWith('SELECT user_id, role')?{bind(){return {first:async()=>({user_id:'visitor',role:'visitor',verified:1,mfa_verified:0,disabled:0,expires_at:Date.now()+60000})}}}:prepare(q);
 assert.equal((await worker.fetch(req('/api/profiles/me',{profile,revision:2}),env)).status,401);
});

test('actors and choreographers use their own offered/requested services and advanced matching fields',()=>{
 const actor={id:'a',...fixture('actor',{services:['acting'],seeking:['directing']})};
 const director={id:'b',...fixture('director',{services:['directing'],seeking:['acting']})};
 assert.ok(matchProfessionalProfiles(actor,director));
 const sameMedium={id:'c',...fixture('actor',{services:['acting'],seeking:['acting'],details:{mediums:['Cinema']}})};
 const viewer={...actor,seeking:['acting'],details:{mediums:['Cinema']}};
 assert.ok(matchProfessionalProfiles(viewer,sameMedium,{plan:'pro'}).reasons.includes('Áreas de interpretação compatíveis'));
});

test('approved technical and dance specialties use existing profile validation, forms and matching',async()=>{
 const services=['ballet_accompaniment','percussion_accompaniment','arrangement','music_licensing','voiceover','audio_restoration','vocal_editing','podcast_editing','spatial_audio','surround','sound_design','foley','foh','monitors','systems_rf','acoustic_consulting','equipment_testing','software_testing'];
 const portal=await (await professionalProfilePortal()).text();
 for(const service of services){
  const provider=validateProfile(fixture('audio_engineer',{services:[service],seeking:[]}));
  const client=validateProfile(fixture('company',{services:[],seeking:[service]}));
  assert.ok(provider,service);assert.ok(client,service);
  assert.ok(portal.includes(service),service);
  assert.deepEqual(matchProfessionalProfiles({...client,id:'client'},{...provider,id:'provider'}).needed,[service]);
 }
});

test('every professional sector can save privately, publish, edit and withdraw in isolation',async t=>{
 const roles={dance_school:'company',director:'producer',producer:'producer',audio_engineer:'producer',mastering:'producer',school:'company',conservatory:'company',student:'student',promoter:'promoter',venue:'venue',company:'company'};
 for(const kind of Object.keys(SECTORS))await t.test(kind,async()=>{
  const {env,sql}=setup();
  try{
   const role=roles[kind]||'artist';
   sql.prepare("UPDATE accounts SET role=? WHERE id='user1'").run(role);
   sql.prepare("UPDATE sessions SET role=? WHERE user_id='user1'").run(role);
   assert.equal((await worker.fetch(req('/perfis/editar/?area='+kind),env)).status,200);
   const privateProfile=fixture(kind,{publishConsent:false,showcaseConsent:false});
   const save=async(profile,revision)=>{
    const result=await worker.fetch(req('/api/profiles/me',{profile,revision}),env);
    assert.equal(result.status,200);return await result.json();
   };
   const mine=async()=>(await (await worker.fetch(req('/api/profiles/me'),env)).json()).profile;
   const read=id=>worker.fetch(req('/api/profiles/public?id='+id,undefined,null),env);
   const first=await save(privateProfile,0);
   assert.equal((await mine()).kind,kind);
   assert.equal(first.published,false);
   assert.equal((await read(first.id)).status,404);
   const second=await save({...privateProfile,publishConsent:true},first.revision);
   assert.equal(second.id,first.id);
   assert.equal(second.published,true);
   assert.equal((await read(first.id)).status,200);
   const third=await save({...privateProfile,publishConsent:true,name:'Nome de ensaio alterado'},second.revision);
   const publicPage=await read(first.id);
   assert.match(await publicPage.text(),/Nome de ensaio alterado/);
   assert.equal((await mine()).revision,third.revision);
   await save(privateProfile,third.revision);
   assert.equal((await read(first.id)).status,404);
  }finally{sql.close();}
 });
});

test('release bundle renders usable editor, moderation and requests scripts with matching CSP',async()=>{
 const {build}=await import('esbuild');
 const vm=await import('node:vm');
 const {outputFiles:[compiled]}=await build({entryPoints:[new URL('../cloudflare/professional-profile-portal.mjs',import.meta.url).pathname],bundle:true,keepNames:true,platform:'node',format:'esm',write:false});
 const {professionalProfilePortal:profilePortal,professionalRequestsPortal:requestsPortal}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
 for(const [role,render] of [['editor',()=>profilePortal()],['moderation',()=>profilePortal({admin:true})],['requests',()=>requestsPortal()]]){
  const res=await render(),html=await res.text();
  const script=html.split('<script>')[1].split('</script>')[0];
  assert.ok(res.headers.get('Content-Security-Policy').includes("sha256-"+createHash('sha256').update(script).digest('base64')),role);
  const el=()=>({children:[],dataset:{},append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children.length=0;},removeAttribute(key){delete this[key];},addEventListener(key,fn){this[key]=fn;}});
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
  const calls=[];
  const id='8191f655-2add-40df-a05e-f3ef5fdb49b2';
  const docs={getElementById:get,createElement:el,createDocumentFragment:el,createTextNode:v=>v,querySelectorAll:()=>[]};
  const reply={success:true,items:[],profiles:[],plan:'free',profile:{...fixture('conservatory'),id,status:'approved',revision:4}};
  vm.runInNewContext(script,{document:docs,location:{href:'https://example.test/perfis/editar/?area=conservatory'},URL,fetch:async path=>{calls.push(path);return {ok:true,json:async()=>reply};}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,role==='editor'?['/api/profiles/me']:role==='moderation'?['/api/profiles/admin/list']:['/api/profiles/requests']);
  if(role==='editor'){
   assert.equal(get('kind').value,'conservatory');
   assert.match(get('sector-heading').textContent,/Conservatório/);
   assert.equal(get('website').required,true);
   assert.equal(get('public-link').hidden,false);
   assert.equal(get('public-link').href,'https://www.studiosb6l.com/perfil/?id='+id);
  }
 }
});

test('canonical Business unlocks its summary, Intermédio and PRO do not, and revocation cannot revive a stale legacy plan',async()=>{
 const {sql,env}=setup();
 try{
  Object.assign(env,{PAID_SUBSCRIPTIONS_VERIFIED:'true',PROFESSIONAL_OPPORTUNITIES_ENABLED:'true'});
  const now=Date.now();
  sql.exec(`
   CREATE TABLE account_onboarding(account_id TEXT PRIMARY KEY,email_verified_at INTEGER,paid_at INTEGER,revoked_at INTEGER,activated_at INTEGER); CREATE TABLE professional_admission_waivers(account_id TEXT PRIMARY KEY,granted_at INTEGER NOT NULL);
   CREATE TABLE payhip_admission_payments(account_id TEXT PRIMARY KEY,revoked_at INTEGER);
   CREATE TABLE paid_subscription_entitlements(account_id TEXT PRIMARY KEY,plan TEXT,paid_until INTEGER,verified_at INTEGER,revoked_at INTEGER);
   INSERT INTO account_onboarding(account_id,email_verified_at,paid_at,revoked_at) VALUES('user1',1,1,NULL);
   INSERT INTO payhip_admission_payments VALUES('user1',NULL);
  `);
  assert.equal((await worker.fetch(req('/api/profiles/me',{profile:fixture(),revision:0}),env)).status,200);
  const local={id:'audit-local',type:'offer',title:'Local fixture',sourceAuthorized:true,public:true,status:'verified',url:'https://example.com/fixture',expiresAt:now+60000,sectors:['musician'],country:'PT',remote:false};
  const global={...local,id:'audit-global',title:'Commercial fixture',country:'ES',remote:true,commercial:true};
  for(const entry of [local,global])sql.prepare('INSERT INTO verified_professional_opportunities VALUES(?,?,?)').run(entry.id,JSON.stringify(entry),entry.expiresAt);
  const response=(kind)=>worker.fetch(req('/api/profiles/'+kind),env);
  const feed=async()=>await (await response('opportunities')).json();
  const own=async()=>await(await response('me')).json();
  sql.prepare('INSERT INTO professional_entitlements VALUES(?,?,?,?,?,NULL)').run('user1','master_pro_monthly','legacy-test',now-2000,now+60000);
  assert.equal((await feed()).plan,'master_pro');
  sql.prepare('INSERT INTO paid_subscription_entitlements VALUES(?,?,?,?,NULL)').run('user1','PRO_BUSINESS',now+60000,now-1000);
  assert.equal((await feed()).subscriptionPlan,'PRO_BUSINESS');
  assert.equal((await own()).opportunityPlan,'master_pro');
  assert.deepEqual((await feed()).items.map(x=>x.id).sort(),[global.id,local.id]);
  assert.equal((await(await response('intelligence')).json()).summary.commercial,1);
  assert.match(await(await response('opportunities/page')).text(),/Plano: PRO Business/);
  for(const plan of ['MASTER_PRO','PRO']){
   sql.prepare('UPDATE paid_subscription_entitlements SET plan=?').run(plan);
   assert.equal((await feed()).plan,'pro');
   assert.equal((await feed()).subscriptionPlan,plan);
   assert.equal((await response('intelligence')).status,403);
   assert.deepEqual((await feed()).items.map(x=>x.id),[local.id]);
  }
  sql.exec("UPDATE paid_subscription_entitlements SET plan='PRO_BUSINESS',revoked_at=1");
  assert.equal((await feed()).plan,'free');
  assert.equal((await own()).plan,'free');
  assert.equal((await response('intelligence')).status,403);
  sql.prepare('UPDATE paid_subscription_entitlements SET revoked_at=NULL,paid_until=?').run(now-1);
  assert.equal((await feed()).plan,'free');
  sql.prepare('UPDATE paid_subscription_entitlements SET paid_until=?').run(now+60000);
  const noConsent=fixture('musician',{matchingConsent:false});
  assert.equal((await worker.fetch(req('/api/profiles/me',{profile:noConsent,revision:1}),env)).status,200);
  assert.equal((await feed()).subscriptionPlan,'PRO_BUSINESS');
  assert.equal((await feed()).items.length,0);
 }finally{sql.close();}
});
