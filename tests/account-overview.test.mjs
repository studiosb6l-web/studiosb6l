import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../cloudflare/artists-api-entry.mjs';
import {accountPortal} from '../cloudflare/account-portal.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';

const cookie='__Host-b6l_session='+'a'.repeat(43);
function settings(role,plan,extra={}){
 const expires=Date.now()+120000;
 const env={PROFESSIONAL_PROFILES_ENABLED:'true',LABEL_RECORDING_ENABLED:'true',RAIO_X_PERSONAL_ENABLED:'true',
  PAID_SUBSCRIPTIONS_VERIFIED:'true',STEMS_ENABLED:'true',STEMS_MODE:'browser',STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('fixture')},
  DB:{prepare(sql){return {bind(){return {first:async()=>{
   if(sql.includes('FROM sessions'))return {user_id:'fixture',role,verified:1,disabled:0,mfa_verified:role==='owner'?1:0,expires_at:expires};
   if(sql.includes('JOIN owner_mfa'))return {id:'fixture'};
   if(sql.includes('SELECT s.plan'))return plan?{plan,paid_until:expires}:null;
   if(sql.includes('SELECT g.account_id'))return {account_id:'fixture'};
   throw Error('Unexpected SQL');
  }}}}}},...extra};
 return env;
}
function overview(env,headers={Cookie:cookie}){
 return worker.fetch(new Request(ACCOUNT_ORIGIN+'/api/auth/account-overview',{headers}),env);
}
test('account overview identifies its own plan and shows only configured studio tools',async()=>{
 for(const [role,plan,label,extra,tools]of [
  ['visitor',null,'VISITOR',{},[]],['artist',null,null,{},[]],
  ['artist','PRO','PRO',{},[]],['artist','MASTER_PRO','MASTER_PRO',{},[]],
  ['artist','MASTER_PRO','MASTER_PRO',{RAIO_X_INTERMEDIATE_ENABLED:'true'},['raio-x']],
  ['artist','PRO_BUSINESS','PRO_BUSINESS',{},['label','raio-x','stems']],
  ['artist','PRO_BUSINESS','PRO_BUSINESS',{STEMS_PILOT_ONLY:'true'},['label','raio-x']],
  ['artist','PRO_BUSINESS','PRO_BUSINESS',{RAIO_X_PERSONAL_ENABLED:'false'},['label','stems']],
  ['artist',null,'AMBASSADOR',{AMBASSADOR_ENABLED:'true'},[]],
  ['owner',null,'ADMIN',{OWNER_ADMIN_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'false',STEMS_PILOT_ONLY:'true'},['label','raio-x','stems']]
 ]){
  const res=await overview(settings(role,plan,extra));assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{success:true,plan:label,tools});
 }
 assert.equal((await overview(settings('artist','PRO_BUSINESS'),{})).status,401);
 const h=await (await overview(settings('artist','PRO_BUSINESS'))).headers;
 assert.equal(h.get('Cache-Control'),'no-store');
});

test('portal starts studio links hidden and clears personal plan and studio links on logout',async()=>{
 const html=await accountPortal({...settings('artist','PRO_BUSINESS'),RUNTIME_READY:true}).text();
 assert.match(html,/hidden data-account-tool="raio-x"/);
 const marker=html.indexOf("const account=document.getElementById('account'),summary=");
 const script=html.slice(html.indexOf('>',html.lastIndexOf('<script',marker))+1,html.indexOf('</script>',marker));
 const nodes=['raio-x','label','stems'].map(id=>({hidden:true,dataset:{accountTool:id}}));
 const account={hidden:true,querySelectorAll:()=>nodes},summary={textContent:''};
 let cb,calls=0;
 vm.runInNewContext(script,{AbortController,
  document:{getElementById:id=>id==='account'?account:summary},
  MutationObserver:class {constructor(fn){cb=fn;} observe(){}},
  fetch:async()=>{calls++;return {ok:true,json:async()=>({success:true,plan:'PRO_BUSINESS',tools:['raio-x','label']})};}
 });
 assert.equal(calls,0);
 account.hidden=false;await cb();
 assert.match(summary.textContent,/PRO Business/);assert.deepEqual(nodes.map(n=>n.hidden),[false,false,true]);
 account.hidden=true;await cb();
 assert.equal(summary.textContent,'');assert.ok(nodes.every(n=>n.hidden));
});

test('all ten locales have two distinct account actions: direct sign-in and visitor registration',()=>{
 const source=readFileSync(new URL('../assets/language-navigation.js',import.meta.url),'utf8').split('// Give sign-in and registration distinct, direct targets on all homepage variants.')[1];
 for(const lang of ['en','pt','es','fr','de','ja','zh','ar','ru','uk']){
  const links=new Map();let removed=false;
  const nav={querySelector:s=>s==='#b6l-my-account-entry'||s==='#b6l-create-account-entry'?links.get(s.slice(1)):{remove(){removed=true;}},prepend(...ns){for(const node of ns)links.set(node.id,node);}};
  const doc={readyState:'complete',documentElement:{lang},querySelector:s=>s==='header .header-shortcuts'?nav:null,createElement:()=>({})};
  vm.runInNewContext(source,{location:{pathname:'/'+lang+'.html'},document:doc});
  const sign=links.get('b6l-my-account-entry'),register=links.get('b6l-create-account-entry');
  assert.ok(removed);assert.equal(sign.href,ACCOUNT_ORIGIN+'/conta/?lang='+lang);
  assert.equal(register.href,'/conta/?tipo=visitor&lang='+lang+'#registration-panel');
  assert.notEqual(sign.textContent,register.textContent);
 }
});
