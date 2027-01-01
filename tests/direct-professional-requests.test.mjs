import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import worker from '../cloudflare/artists-api-entry.mjs';
import {validateDirectRequest} from '../cloudflare/professional-profiles-api.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const token=user=>user.repeat(43);
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['001_sessions','002_accounts','009_professional_profiles','010_verified_professional_opportunities','011_master_professional_entitlements','014_private_inbox'])sql.exec(readFileSync('cloudflare/migrations/'+name+'.sql','utf8'));
 const profiles={};
 for(const user of ['a','b','c','o']){
  const role=user==='o'?'owner':'artist';profiles[user]=crypto.randomUUID();
  sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run(user,user+'@example.test',role,'fixture',1,0,1);
  sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(token(user)).digest('hex'),user,role,1,user==='o'?1:0,0,Date.now()+600000);
  const data={kind:'singer',name:'Profissional '+user,country:'Portugal',city:'Lisboa',bio:'Cantor profissional para sessões e projetos musicais.',services:['singing'],seeking:[],workMode:'both',available:true,publishConsent:true,matchingConsent:true,showcaseConsent:false,photoRights:false,details:{voice:'Tenor',voiceTypes:[],genres:[],languages:[]}};
  sql.prepare('INSERT INTO professional_profiles(id,account_id,kind,data,submission_id,updated_at) VALUES(?,?,?,?,?,?)').run(profiles[user],user,'singer',JSON.stringify(data),'fixture',1);
  sql.prepare('INSERT INTO professional_publications VALUES(?,?,?,?,?,?,?,?)').run(profiles[user],user,JSON.stringify(data),1,0,1,'pt',1);
 }
 const wrap=(query,args=[])=>({bind(...values){return wrap(query,values);},first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(query).run(...args).changes)}})});
 const DB={prepare:q=>wrap(q),batch:async statements=>{sql.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 return {sql,profiles,env:{DB,PROFESSIONAL_PROFILES_ENABLED:'true',PROFESSIONAL_OPPORTUNITIES_ENABLED:'true',PRIVATE_INBOX_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}}};
}
const sample=()=>({title:'Procuro tenor para gravação cinematográfica',sector:'singer',service:'singing',specialty:'Tenor',country:'Portugal',city:'Lisboa',workMode:'remote',paymentType:'paid',budget:'500 EUR, condições a acordar',deadline:new Date(Date.now()+14*86400000).toISOString().slice(0,10),description:'Gravação de voz para uma composição original. Materiais e direitos de utilização serão acordados por escrito.',languages:['pt','en'],rightsConfirmed:true,acceptReplies:true});
function req(path,user='a',body){return new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json',...(user?{Cookie:'__Host-b6l_session='+token(user)}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
const call=(env,path,user,body)=>worker.fetch(req('/api/profiles/'+path,user,body),env);
const create=async(env,data=sample())=>{const id='direct:'+crypto.randomUUID(),r=await call(env,'requests','a',{id,request:data});assert.equal(r.status,201,await r.clone().text());return id;};
const review=(env,id,decision='approve')=>call(env,'admin/requests/review','o',{id,revision:1,decision});
test('validation distinguishes payment types, rights, deadlines and private contact data',()=>{
 for(const paymentType of ['paid','unpaid','royalties'])assert.ok(validateDirectRequest({...sample(),paymentType}));
 for(const patch of [{sector:'unknown'},{service:'unknown'},{paymentType:'unknown'},{rightsConfirmed:false},{acceptReplies:false},{deadline:'2026-02-31'},{description:'Email: private@example.test'},{specialty:'https://example.test'},{ownerAccountId:'victim'},{city:'',workMode:'onsite'},{languages:['bad value']}])assert.equal(validateDirectRequest({...sample(),...patch}),null);
});
test('request persistence is authenticated, idempotent and private until MFA review',async()=>{
 const {env,sql}=fixture(),body={id:'direct:'+crypto.randomUUID(),request:sample()};
 assert.equal((await call(env,'requests',null,body)).status,401);
 assert.equal((await call(env,'requests','a',body)).status,201);assert.equal((await call(env,'requests','a',body)).status,200);
 assert.equal((await call(env,'requests','b',body)).status,409);
 assert.equal((await(await call(env,'requests/public',null)).json()).items.length,0);
 assert.equal((await(await call(env,'requests','b')).json()).items.length,0);
 assert.equal((await call(env,'admin/requests','b')).status,403);
 sql.prepare("UPDATE sessions SET mfa_verified=0 WHERE user_id='o'").run();assert.equal((await review(env,body.id)).status,401);
 sql.prepare("UPDATE sessions SET mfa_verified=1 WHERE user_id='o'").run();assert.equal((await review(env,body.id)).status,200);
 const feed=await(await call(env,'requests/public',null)).json();assert.equal(feed.items.length,1);assert.equal(feed.items[0].paymentType,'paid');assert.equal(feed.items[0].budget,body.request.budget);assert.ok(!JSON.stringify(feed).includes('ownerAccountId'));assert.ok(!JSON.stringify(feed).includes('reviewedBy'));assert.ok(!JSON.stringify(feed).includes('@example.test'));
});
test('only the author closes a request and closure removes it from public and personalized feeds',async()=>{
 const {env}=fixture(),id=await create(env);await review(env,id);
 let feed=await(await call(env,'opportunities','b')).json();assert.ok(feed.items.some(i=>i.id===id));assert.ok(!JSON.stringify(feed).includes('ownerAccountId'));assert.ok(!JSON.stringify(feed).includes('reviewedBy'));
 assert.equal((await call(env,'requests/close','b',{id,revision:2})).status,403);
 assert.equal((await call(env,'requests/close','a',{id,revision:1})).status,409);
 assert.equal((await call(env,'requests/close','a',{id,revision:2})).status,200);
 assert.equal((await(await call(env,'requests/public',null)).json()).items.length,0);
 assert.equal((await(await call(env,'opportunities','b')).json()).items.length,0);
});
test('replies use the existing private inbox and stop for closed requests, blocks and withdrawn consent',async()=>{
 const {env,sql,profiles}=fixture(),id=await create(env);await review(env,id);
 const message=()=>({id:crypto.randomUUID(),toProfile:profiles.a,opportunityId:id,body:'Tenho interesse neste pedido profissional.'});
 const send=data=>worker.fetch(req('/api/inbox/messages','b',data),env);
 assert.equal((await send(message())).status,403);
 sql.prepare('INSERT INTO inbox_preferences VALUES(?,1)').run('b');assert.equal((await send(message())).status,201);
 sql.prepare('INSERT INTO inbox_blocks VALUES(?,?)').run('a','b');assert.equal((await send(message())).status,403);sql.prepare('DELETE FROM inbox_blocks').run();
 assert.equal((await send({...message(),toProfile:profiles.c})).status,403);
 await call(env,'requests/close','a',{id,revision:2});assert.equal((await send(message())).status,403);
});
test('capacity, STOP, preview, CSRF, disabled accounts and unpublished author profiles fail closed',async()=>{
 const {env,sql}=fixture();
 const input={id:'direct:'+crypto.randomUUID(),request:sample()};
 for(const flags of [{STOP_SERVICE:'true'},{PREVIEW_ISOLATED:'true'},{PRIVATE_INBOX_ENABLED:'false'}])assert.equal((await call({...env,...flags},'requests','a',input)).status,503);
 const foreign=req('/api/profiles/requests','a',input);foreign.headers.set('Origin','https://evil.test');assert.equal((await worker.fetch(foreign,env)).status,403);
 sql.prepare("UPDATE accounts SET disabled=1 WHERE id='a'").run();assert.equal((await call(env,'requests','a',input)).status,401);sql.prepare("UPDATE accounts SET disabled=0 WHERE id='a'").run();
 for(let i=0;i<5;i++)await create(env);assert.equal((await call(env,'requests','a',input)).status,429);
 sql.prepare('DELETE FROM professional_publications WHERE account_id=?').run('a');assert.equal((await call(env,'requests','a',input)).status,409);
});
test('request portal is authenticated, has matching CSP and no mailto publication path',async()=>{
 const {env}=fixture();assert.equal((await worker.fetch(req('/pedidos/',null),env)).status,302);
 const response=await worker.fetch(req('/pedidos/','a'),env),html=await response.text();assert.equal(response.status,200);
 const script=html.split('<script>')[1].split('</script>')[0];new vm.Script(script);assert.ok(response.headers.get('Content-Security-Policy').includes(createHash('sha256').update(script).digest('base64')));assert.ok(html.includes('Participação em royalties'));assert.ok(!script.includes('innerHTML'));
 // The public Opportunities landing was deliberately retired; the authenticated
 // portal and its CSP above remain tested independently of that landing page.
 const page=readFileSync('oportunidades/index.html','utf8');
 assert.match(page,/<meta name="robots" content="noindex,follow">/);
 assert.doesNotMatch(page,/mailto:|<form\b|<article\b/i);
});

test('disabled or unpublished advertisers disappear from public and personalized discovery',async()=>{const {env,sql}=fixture(),id=await create(env);await review(env,id);for(const statement of ["UPDATE accounts SET disabled=1 WHERE id='a'","DELETE FROM professional_publications WHERE account_id='a'"]){sql.exec(statement);assert.equal((await(await call(env,'requests/public',null)).json()).items.length,0);assert.equal((await(await call(env,'opportunities','b')).json()).items.length,0);sql.prepare("INSERT INTO inbox_preferences VALUES('b',1) ON CONFLICT DO NOTHING").run();const target=sql.prepare("SELECT id FROM professional_profiles WHERE account_id='a'").get();assert.equal((await worker.fetch(req('/api/inbox/messages','b',{id:crypto.randomUUID(),toProfile:target.id,opportunityId:id,body:'Resposta ao pedido profissional.'}),env)).status,403);sql.exec("UPDATE accounts SET disabled=0 WHERE id='a'");}});

test('paid application sends after explicit review, then deduplicates and reaches only the approved inbox',async t=>{
 const {env,sql,profiles}=fixture();t.after(()=>sql.close());
 for(const file of ['migrations/003_account_onboarding','migrations/006_payhip_admission','migrations/030_professional_admission_waivers','paid-subscription-schema'])
  sql.exec(readFileSync('cloudflare/'+file+'.sql','utf8'));
 const now=Date.now();
 for(const user of ['b','c']){
  sql.prepare('INSERT INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES (?,?,?,?)').run(user,user.repeat(64),now-1000,now-1000);
  sql.prepare('INSERT INTO payhip_admission_payments VALUES (?,?,?,NULL)').run('admission-'+user,user,now-1000);
  sql.prepare('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)').run(user,'subscription-'+user,user==='b'?'MASTER_PRO':'PRO',now-1000,now+3e6);
  sql.prepare('INSERT INTO inbox_preferences VALUES (?,1)').run(user);
 }
 Object.assign(env,{APPLICATION_DRAFTS_ENABLED:'true',APPLICATION_SEND_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true'});
 const id=await create(env);await review(env,id);
 const draft=async(user,override={})=>worker.fetch(req('/api/profiles/application-draft?id='+encodeURIComponent(id),user),{...env,...override});
 assert.equal((await draft('c')).status,403);
 assert.doesNotMatch(await(await draft('b',{APPLICATION_SEND_ENABLED:'false'})).text(),/Autorizar e enviar/);
 const page=await draft('b');
 assert.equal(page.status,200);assert.match(page.headers.get('Content-Security-Policy'),/form-action 'self'/);
 const body=await page.text();assert.match(body,/Autorizar e enviar/);
 const fields=Object.fromEntries([...body.matchAll(/type="hidden" name="([^"]*)" value="([^"]*)"/g)].map(([,k,v])=>[k,v]));
 const data={...fields,id,confirm:'yes',name:'Artista de Ensaio',experience:'Prática em áudio.',message:'Quero apresentar a minha candidatura.'};
 const send=(change={},user='b',settings={},source=origin)=>worker.fetch(
  new Request(origin+'/api/profiles/application-send',{method:'POST',
   headers:{Origin:source,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-b6l_session='+token(user)},
   body:new URLSearchParams({...data,...change})}),{...env,...settings});
 assert.equal((await send({confirm:'no'})).status,400);
 assert.equal((await send({toProfile:profiles.c})).status,400);
 assert.equal((await send({seal:'0'.repeat(64)})).status,409);
 assert.equal((await send({},'c')).status,403);
 assert.equal((await send({},'b',{},'https://unknown.example')).status,403);
 const previous=sql.prepare('SELECT data FROM verified_professional_opportunities WHERE id=?').get(id).data;
 sql.prepare('UPDATE verified_professional_opportunities SET data=? WHERE id=?').run(JSON.stringify({...JSON.parse(previous),title:'Outro pedido profissional'}),id);
 assert.equal((await send()).status,409);
 sql.prepare('UPDATE verified_professional_opportunities SET data=? WHERE id=?').run(previous,id);
 sql.prepare('INSERT INTO inbox_blocks VALUES(?,?)').run('a','b');
 assert.equal((await send()).status,403);
 sql.prepare('DELETE FROM inbox_blocks').run();
 sql.prepare("UPDATE paid_subscription_entitlements SET revoked_at=? WHERE account_id='b'").run(now);
 assert.equal((await send()).status,403);
 sql.prepare("UPDATE paid_subscription_entitlements SET revoked_at=NULL WHERE account_id='b'").run();
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM inbox_messages').get().n,0);
 const receipt=await send();assert.equal(receipt.status,201,await receipt.clone().text());assert.match(await receipt.text(),/Candidatura enviada/);
 assert.equal((await send()).status,200);
 assert.equal((await send({message:'Texto novo.'})).status,409);
 const delivered=await(await worker.fetch(req('/api/inbox/messages','a'),env)).json();
 assert.equal(delivered.messages.length,1);assert.equal(delivered.unread,1);
 assert.match(delivered.messages[0].body,/Artista de Ensaio.*Prática em áudio.*Quero apresentar/s);
 assert.equal((await(await worker.fetch(req('/api/inbox/messages','c'),env)).json()).messages.length,0);
});
