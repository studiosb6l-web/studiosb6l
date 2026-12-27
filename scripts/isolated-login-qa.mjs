import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {hashPassword} from '../cloudflare/password-verifier.mjs';

const account='8ada1c4a636906c35b369d4d682f6d4e';
const token=process.env.CLOUDFLARE_API_TOKEN;
assert(token,'Existing Cloudflare action credential is unavailable');
assert.equal(process.env.GITHUB_REF,'refs/heads/qa/login-edge-20261227');
const suffix=randomBytes(5).toString('hex');
const name='b6l-login-qa-'+suffix;
const origin='https://'+name+'.studiosb6l.workers.dev';
const dir=mkdtempSync(join(tmpdir(),'b6l-login-qa-'));
async function api(method,path,body){
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)});
 const v=await r.json();
 assert(r.ok&&v.success,'Cloudflare '+method+' '+path.split('/').slice(0,3).join('/')+' returned '+r.status+' ('+(v.errors??[]).map(e=>e.code).join(',')+')');
 return v.result;
}
const oldOrigin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const origFile='cloudflare/auth-origins.mjs', entry='cloudflare/qa-login-only.mjs';
const saved=readFileSync(origFile,'utf8');
assert.equal(saved.split(oldOrigin).length,2);
let db, mayHaveUploaded=false;
try{
 const created=await api('POST','/d1/database',{name});
 assert.equal(created.name,name);
 assert(/^[a-f0-9-]{36}$/.test(created.uuid));
 db=created.uuid;
 const password=randomBytes(30).toString('base64url');
 const hash=await hashPassword(password);
 for(const file of ['001_sessions.sql','002_accounts.sql','013_visitor_accounts.sql']){
  let statements=readFileSync('cloudflare/migrations/'+file,'utf8').replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(x=>x&&!x.startsWith('PRAGMA'));
  for(const sql of statements)await api('POST','/d1/database/'+db+'/query',{sql});
 }
 await api('POST','/d1/database/'+db+'/query',{sql:'INSERT INTO accounts VALUES (?,?,?,?,?,?,?)',params:['qa-visitor','qa@studio.invalid','visitor',hash,1,0,Date.now()]});
 writeFileSync(origFile,saved.replace(oldOrigin,origin));
 writeFileSync(entry,`import app from './artists-api-entry.mjs';
const allowed=new Set(['/conta/','/api/auth/login','/api/auth/session','/api/auth/account-overview','/api/auth/logout']);
export default {fetch(request,env,ctx){const u=new URL(request.url);return u.origin===${JSON.stringify(origin)}&&allowed.has(u.pathname)?app.fetch(request,env,ctx):new Response('Not found',{status:404});}};`);
 const config=join(dir,'wrangler.json');
 writeFileSync(config,JSON.stringify({name,account_id:account,main:process.cwd()+'/'+entry,compatibility_date:'2026-11-19',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false,d1_databases:[{binding:'DB',database_name:name,database_id:db}],vars:{LOGIN_ENABLED:'true',VISITOR_ENABLED:'true',REGISTRATION_ENABLED:'false'},ratelimits:[{name:'AUTH_RATE_LIMIT',namespace_id:String(parseInt(suffix.slice(0,8),16)),simple:{limit:10,period:60}}]}));
 mayHaveUploaded=true;
 const run=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--config',config],{env:{...process.env,WRANGLER_SEND_METRICS:'false'},timeout:120000,encoding:'utf8'});
 if(run.status!==0) throw Error('Wrangler deployment failed (status '+run.status+'): '+String(run.stderr).split('\n').filter(l=>/code:|ERROR|not authorized|permission/i.test(l)).slice(0,5).join(' ').replaceAll(token,'[masked]'));
 const get=(path,options={})=>fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(12000),...options});
 let p;
 for(let i=0;i<6;i++){p=await get('/conta/');if(p.ok)break;await new Promise(r=>setTimeout(r,2000));}
 assert.equal(p.status,200);assert((await p.text()).includes('id="login-status"'));
 const post=(path,payload,cookie)=>get(path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(payload)});
 assert.equal((await get('/api/auth/session')).status,401);
 assert.equal((await post('/api/auth/login',{email:'qa@studio.invalid',password:'incorrect-fixture'})).status,401);
 const login=await post('/api/auth/login',{email:'qa@studio.invalid',password});
 assert.equal(login.status,200);
 const sc=login.headers.get('set-cookie')??'';
 assert.match(sc,/^__Host-b6l_session=.*HttpOnly.*Secure.*SameSite=Strict|^__Host-b6l_session=.*Secure.*HttpOnly.*SameSite=Strict/i);
 const cookie=sc.split(';')[0];
 assert.equal((await get('/api/auth/session',{headers:{Cookie:cookie}})).status,200);
 const overview=await get('/api/auth/account-overview',{headers:{Cookie:cookie}});
 assert.equal((await overview.json()).plan,'VISITOR');
 assert.equal((await post('/api/auth/logout',{},cookie)).status,200);
 assert.equal((await get('/api/auth/session',{headers:{Cookie:cookie}})).status,401);
 console.log('Cloudflare QA passed: account page, failed login, successful VISITOR login, session and logout');
}finally{
 writeFileSync(origFile,saved);
 rmSync(entry,{force:true});rmSync(dir,{recursive:true,force:true});
 let errors=0;
 if(mayHaveUploaded)try{await api('DELETE','/workers/scripts/'+name);}catch(e){if(!String(e.message).includes('404')){errors++;console.log('QA Worker cleanup needs attention: '+name);}}
 if(db)try{await api('DELETE','/d1/database/'+db);}catch{errors++;console.log('QA D1 cleanup needs attention: '+name);}
 assert.equal(errors,0,'Temporary resource cleanup incomplete');
 if(db)console.log('Temporary QA resources removed; production untouched');
}
