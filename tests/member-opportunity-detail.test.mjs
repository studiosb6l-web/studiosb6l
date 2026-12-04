import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {memberOpportunityDetail,memberOpportunityPage,publicOpportunityPreview,splitApprovedExternalListings} from '../cloudflare/member-opportunity-detail.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';

const now=Date.now(), expiry=now+86400000,id='official-synthetic-casting';
const detail='Condições de candidatura exclusivamente de teste.';
const source='https://casting.example/official';
async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const n of ['migrations/001_sessions','migrations/002_accounts','migrations/003_account_onboarding','migrations/006_payhip_admission','migrations/009_professional_profiles','migrations/011_master_professional_entitlements','migrations/013_visitor_accounts','paid-subscription-schema','member-opportunity-details-schema'])sql.exec(readFileSync(new URL('../cloudflare/'+n+'.sql',import.meta.url),'utf8'));
 const run=(q,...args)=>sql.prepare(q).run(...args);
 const tokens={};
 for(const [i,user] of ['visitor','admission-only','plan-only','pro','business','intermediate','expired','revoked'].entries()){
  const {token,hash}=await createSessionToken();tokens[user]=token;
  const role=user==='visitor'?'visitor':'artist';
  run('INSERT INTO accounts VALUES (?,?,?,?,1,0,?)',user,user+'@test.invalid',role,'not-a-real-password',now);
  run('INSERT INTO sessions VALUES (?,?,?,1,0,0,?)',hash,user,role,expiry);
  if(!['visitor','plan-only'].includes(user)){
   run('INSERT INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES (?,?,?,?)',user,String(i).repeat(64),now-3000,now-3000);
   run('INSERT INTO payhip_admission_payments VALUES (?,?,?,?)','fixture-'+user,user,now-3000,user==='revoked'?now:null);
  }
  if(['plan-only','pro','business','expired','revoked'].includes(user))run('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)',user,'fixture-sub-'+user,user==='business'?'PRO_BUSINESS':'PRO',now-2000,user==='expired'?now-1000:expiry);
  if(user==='intermediate')run('INSERT INTO professional_entitlements VALUES (?,?,?,?,?,NULL)',user,'master_pro_monthly','fixture-master',now-2000,expiry);
 }
 run('INSERT INTO member_opportunity_details VALUES (?,?,?,?,?)',id,detail,source,1,expiry);
 const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)??null;}};}};}};
 const env={DB,MEMBER_OPPORTUNITY_DETAILS_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const call=(user,{override={},listing=id,method='GET',html=false}={})=>{
  const q=new URL('https://studiosb6l-test.invalid/api/opportunities/member-detail');q.searchParams.set('id',listing);
  const headers={'CF-Connecting-IP':'192.0.2.10'};
  if(user)headers.Cookie=SESSION_COOKIE+'='+tokens[user];
  return (html?memberOpportunityPage:memberOpportunityDetail)(new Request(q,{headers,method}),{...env,...override});
 };
 return {call,run,sql};
}
test('only active eligible plans with a verified paid admission see the detail and link',async t=>{
 const f=await fixture(t);const writes=f.sql.totalChanges;
 for(const user of ['pro','business','intermediate']){
  const r=await f.call(user);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(await r.json(),{id,detail,sourceUrl:source});
 }
 for(const user of [null,'visitor','admission-only','plan-only','expired','revoked']){
  const r=await f.call(user);assert.equal(r.status,user?403:401);
  assert.doesNotMatch(await r.text(),/casting\.example|exclusivamente/);
 }
 assert.equal(f.sql.totalChanges,writes);
});
test('disabled flag, unpublished listing, malformed link and expiry never expose details',async t=>{
 const f=await fixture(t);
 assert.equal((await f.call('pro',{override:{MEMBER_OPPORTUNITY_DETAILS_ENABLED:'false'}})).status,503);
 assert.equal((await f.call('pro',{override:{PAID_SUBSCRIPTIONS_VERIFIED:'false'}})).status,403);
 assert.equal((await f.call('pro',{method:'POST'})).status,405);
 assert.equal((await f.call('pro',{listing:'missing'})).status,404);
 f.run('UPDATE member_opportunity_details SET approved=0');
 assert.equal((await f.call('pro')).status,404);
 f.run('UPDATE member_opportunity_details SET approved=1,source_url=?','http://casting.example/insecure');
 assert.equal((await f.call('pro')).status,404);
 f.run('UPDATE member_opportunity_details SET source_url=?,expires_at=?',source,now-100);
 assert.equal((await f.call('pro')).status,404);
});

test('the public projection retains the teaser but not the full text or official link',()=>{
 const input={id,title:'Casting de teste',country:'Portugal',source:'Teatro de teste',expiresAt:new Date(expiry).toISOString(),
  detail,description:detail,sourceUrl:source,applyUrl:source+'?candidate=private',verified:true};
 const visible=publicOpportunityPreview(input);
 assert.equal(visible.title,input.title);
 assert.equal(visible.url,'/oportunidades/ver/?id='+id);
 for(const key of ['detail','description','sourceUrl','applyUrl'])assert.equal(Object.hasOwn(visible,key),false);
 assert.doesNotMatch(JSON.stringify(visible),/casting\.example|exclusivamente/);
 assert.equal(publicOpportunityPreview({...input,verified:false}),null);
 assert.equal(publicOpportunityPreview(input,expiry+1),null);
});

test('private account HTML reveals nothing before verified login and opens details for eligible members',async t=>{
 const f=await fixture(t);
 const anon=await f.call(null,{html:true});const restricted=await anon.text();
 assert.match(restricted,/href="\/conta\/"/);
 assert.match(restricted,/Voltar a verificar o acesso/);
 assert.doesNotMatch(restricted,/casting\.example|exclusivamente/);
 const paid=await f.call('pro',{html:true});
 assert.match(paid.headers.get('Cache-Control'),/no-store/);
 assert.match(await paid.text(),/https:\/\/casting\.example\/official/);
});
test('staging separates the verified Disney teaser from complete private records',()=>{
 const row={id,title:'Casting de teste',country:'Estados Unidos',countryCode:'US',city:'Orlando',source:'Disney Live Entertainment',
  expiresAt:new Date(expiry).toISOString(),description:detail,sourceUrl:'https://www.disneycareers.com/en/auditions',verified:true};
 const approval=[{authorized:true,name:row.source,origin:'https://www.disneycareers.com'}];
 const {previews,privateRecords}=splitApprovedExternalListings({items:[row],sources:approval,now});
 assert.equal(previews[0].featureBrand,'Disney');
 assert.equal(previews[0].memberAccess,'pro');
 assert.doesNotMatch(JSON.stringify(previews),/disneycareers\.com|exclusivamente/);
 assert.equal(privateRecords[0].detail,detail);
 assert.equal(privateRecords[0].source_url,row.sourceUrl);
 assert.throws(()=>splitApprovedExternalListings({items:[row],sources:[],now}),/Cannot stage/);
});
