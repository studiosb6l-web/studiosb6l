import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker from '../cloudflare/artists-api-entry.mjs';
import {privateInboxPortal} from '../cloudflare/private-inbox-portal.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const tokens={a:'a'.repeat(43),b:'b'.repeat(43),c:'c'.repeat(43)};
function setup(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['001_sessions','002_accounts','009_professional_profiles','011_master_professional_entitlements','014_private_inbox','028_private_groups'])sql.exec(readFileSync('cloudflare/migrations/'+name+'.sql','utf8'));
 const profiles={};for(const user of ['a','b','c']){
  profiles[user]=crypto.randomUUID();
  sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run(user,user+'@example.test','artist','fixture',1,0,1);
  sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run(createHash('sha256').update(tokens[user]).digest('hex'),user,'artist',1,0,0,Date.now()+600000);
  sql.prepare('INSERT INTO professional_profiles(id,account_id,kind,data,submission_id,updated_at) VALUES(?,?,?,?,?,?)').run(profiles[user],user,'musician',JSON.stringify({name:'Artista '+user}),'fixture',1);
 }
 const wrap=(q,args=[])=>({bind(...values){return wrap(q,values);},first:async()=>sql.prepare(q).get(...args)||null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})});
 const DB={prepare:q=>wrap(q),batch:async stmts=>{sql.exec('BEGIN');try{const r=[];for(const stmt of stmts)r.push(await stmt.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {sql,profiles,env:{DB,PRIVATE_INBOX_ENABLED:'true',PRIVATE_GROUPS_ENABLED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}}};
}
function req(path,user='a',data){return new Request(origin+path,{method:data===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json',...(user?{Cookie:'__Host-b6l_session='+tokens[user]}:{})},body:data===undefined?undefined:JSON.stringify(data)});}
const call=(env,path,user,data)=>worker.fetch(req('/api/groups'+path,user,data),env);
function consent(sql,...users){for(const user of users)sql.prepare('INSERT INTO inbox_preferences VALUES(?,1)').run(user);}
function payload(profiles){return {id:crypto.randomUUID(),toProfile:profiles.b,body:'Olá, procuro um músico para colaborar.'};}

const read=async r=>r.json();
const body=title=>({title,category:'classes'});
async function create(env, user='a'){const r=await call(env,'/create',user,body('Turma de Piano'));assert.equal(r.status,201);return (await read(r)).id;}
test('groups are off by default, require login, and show rules in each category', async()=>{
 const {env,sql}=setup();
 assert.equal((await call({...env,PRIVATE_GROUPS_ENABLED:undefined},'',null)).status,503);
 assert.equal((await call(env,'',null)).status,401);
 const anonymous=await worker.fetch(req('/grupos/',null),env);assert.equal(anonymous.status,302);
 const page=await worker.fetch(req('/grupos/','a'),env);assert.equal(page.status,200);
 const html=await page.text();assert.match(html,/Turmas.*Professores.*Grupos de trabalho/s);assert.match(html,/não vê o histórico anterior/);
 assert.match(page.headers.get('Content-Security-Policy'),/sha256-/);
 const inbox=await worker.fetch(req('/mensagens/','a'),env);assert.match(await inbox.text(),/href="\/grupos\/"/);
 const offInbox=await worker.fetch(req('/mensagens/','a'),{...env,PRIVATE_GROUPS_ENABLED:undefined});assert.doesNotMatch(await offInbox.text(),/href="\/grupos\/"/);
 const foreign=req('/api/groups/create','a',body('Foreign'));foreign.headers.set('Origin','https://foreign.example');assert.equal((await worker.fetch(foreign,env)).status,403);
 sql.prepare('UPDATE professional_profiles SET blocked=1 WHERE account_id=?').run('a');
 assert.equal((await call(env,'/create','a',body('No profile'))).status,403);
});
test('teacher invite, accept, send, reply, and leave; only members see new messages',async()=>{
 const {env,sql,profiles}=setup();consent(sql,'a','b','c');const g=await create(env),base='/'+g;
 assert.equal((await call(env,base+'/posts','a',{body:'Mensagem anterior'})).status,201);
 assert.equal((await call(env,base+'/invite','a',{profileId:profiles.b})).status,201);
 assert.equal((await call(env,base+'/posts','b')).status,404);
 assert.equal((await call(env,base+'/posts','c')).status,404);
 assert.equal((await read(await call(env,'','b'))).groups[0].status,'pending');
 assert.equal((await read(await call(env,'','c'))).groups.length,0);
 assert.equal((await call(env,base+'/accept','b',{})).status,200);
 assert.equal((await read(await call(env,base+'/posts','b'))).posts.length,0);
 assert.equal((await call(env,base+'/invite','b',{profileId:profiles.c})).status,403);
 assert.equal((await call(env,base+'/posts','a',{body:'Exercícios para terça-feira'})).status,201);
 assert.equal((await read(await call(env,base+'/posts','b'))).posts[0].body,'Exercícios para terça-feira');
 assert.equal((await call(env,base+'/posts','b',{body:'Recebi, professor.'})).status,201);
 assert.equal((await read(await call(env,base+'/posts','a'))).posts.at(-1).body,'Recebi, professor.');
 assert.equal((await call(env,base+'/leave','b',{})).status,200);
 assert.equal((await call(env,base+'/posts','b')).status,404);
 assert.equal((await call(env,base+'/close','a',{})).status,200);
 assert.equal((await call(env,base+'/posts','a')).status,404);
});
test('no bulk invitation, blocked profiles, refusal and capacity', async()=>{
 const {env,sql,profiles}=setup();consent(sql,'a','b','c');const id=await create(env),p='/'+id;
 assert.equal((await call(env,p+'/invite','a',{profileId:[profiles.b,profiles.c]})).status,400);
 sql.prepare('INSERT INTO inbox_blocks VALUES(?,?)').run('b','a');
 assert.equal((await call(env,p+'/invite','a',{profileId:profiles.b})).status,409);
 sql.prepare('DELETE FROM inbox_blocks').run();
 assert.equal((await call(env,p+'/invite','a',{profileId:profiles.b})).status,201);
 assert.equal((await call(env,p+'/decline','b',{})).status,200);
 assert.equal((await call(env,p+'/posts','b')).status,404);
 assert.equal((await call(env,p+'/invite','a',{profileId:profiles.b})).status,409);
 const ins=sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)');
 const join=sql.prepare("INSERT INTO private_group_participants(group_id,account_id,status,invited_at) VALUES(?,?,'active',?)");
 for(let i=0;i<11;i++){const u='extra'+i;ins.run(u,u+'@example.test','artist','fixture',1,0,1);join.run(id,u,Date.now());}
 assert.equal((await call(env,p+'/invite','a',{profileId:profiles.c})).status,409);
});
test('blocked peers cannot see one another’s posts, and only visible abuse can be reported',async()=>{
 const {env,sql,profiles}=setup();consent(sql,'a','b','c');const p='/'+await create(env);
 await call(env,p+'/invite','a',{profileId:profiles.b});await call(env,p+'/accept','b',{});await call(env,p+'/posts','a',{body:'Texto para teste'});
 const [{seq}]=(await read(await call(env,p+'/posts','b'))).posts;
 assert.equal((await call(env,p+'/report','c',{seq,reason:'Não deve poder ler'})).status,404);
 assert.equal((await call(env,p+'/report','b',{seq,reason:'Conteúdo abusivo de ensaio'})).status,201);
 assert.equal((await call(env,'/admin/reports','a')).status,403);
 sql.prepare('INSERT INTO inbox_blocks VALUES(?,?)').run('b','a');
 assert.equal((await read(await call(env,p+'/posts','b'))).posts.length,0);
});
