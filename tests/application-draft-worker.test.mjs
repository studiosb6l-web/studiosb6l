import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../cloudflare/artists-api-entry.mjs';
import {createSessionToken,SESSION_COOKIE} from '../cloudflare/session-tokens.mjs';

const local='https://studiosb6l-test.invalid';
const postingId='direct:f43a9830-1f91-4adb-824a-26cb3871b081';
const now=Date.now();
const deadline=now+86400000;
const person={kind:'conductor',name:'Maestrina Teste',country:'Portugal',city:'Lisboa',
 bio:'Experiência fictícia em direção sinfónica.',services:['performance'],seeking:[],
 workMode:'onsite',available:true,publishConsent:false,matchingConsent:false,
 showcaseConsent:false,photoRights:false,details:{conducting:['Direção musical'],ensembles:['Banda Teste']}};

async function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 for(const n of [
  'migrations/001_sessions','migrations/002_accounts','migrations/003_account_onboarding',
  'migrations/006_payhip_admission','migrations/009_professional_profiles',
  'migrations/010_verified_professional_opportunities','migrations/011_master_professional_entitlements',
  'paid-subscription-schema'
 ])sql.exec(readFileSync(new URL('../cloudflare/'+n+'.sql',import.meta.url),'utf8'));
 const run=(q,...args)=>sql.prepare(q).run(...args);
 const tokens={};
 for(const account of ['intermediate','pro','business','organizer']){
  const role=account==='organizer'?'promoter':'artist';
  const {token,hash}=await createSessionToken();
  tokens[account]=token;
  run('INSERT INTO accounts VALUES (?,?,?,?,1,0,?)',account,account+'@invalid.example',role,'not-a-password',now);
  run('INSERT INTO sessions VALUES (?,?,?,1,0,0,?)',hash,account,role,deadline);
  run('INSERT INTO professional_profiles (id,account_id,kind,data,submission_id,updated_at) VALUES (?,?,?,?,?,?)',
   account+'-profile',account,account==='organizer'?'promoter':person.kind,
   JSON.stringify(account==='organizer'?{name:'Banda Organizadora Teste'}:person),'fixture',now);
 }
 run('INSERT INTO professional_publications (profile_id,account_id,data,revision,country,approved_at) VALUES (?,?,?,?,?,?)',
  'organizer-profile','organizer',JSON.stringify({name:'Banda Organizadora Teste'}),1,'Portugal',now);
 const posting={id:postingId,ownerAccountId:'organizer',profileId:'organizer-profile',title:'Direção de banda filarmónica',
  direct:true,status:'verified',sourceAuthorized:true,public:true,expiresAt:deadline,submitted:{acceptReplies:true}};
 run('INSERT INTO verified_professional_opportunities VALUES (?,?,?)',postingId,JSON.stringify(posting),deadline);
 for(const [account,plan] of [['intermediate','master_pro_monthly'],['pro','pro_monthly']]){
  run('INSERT INTO professional_entitlements VALUES (?,?,?,?,?,NULL)',account,plan,'fixture-'+plan,now-1000,deadline);
 }
 run('INSERT INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES (?,?,?,?)',
  'business','a'.repeat(64),now-1000,now-1000);
 run('INSERT INTO payhip_admission_payments VALUES (?,?,?,NULL)','synthetic-admission','business',now-1000);
 run('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)','business','synthetic-plan','PRO_BUSINESS',now-1000,deadline);
 const DB={prepare(q){return {bind(...args){return {async first(){return sql.prepare(q).get(...args)??null;}};}};}};
 const env={DB,PROFESSIONAL_PROFILES_ENABLED:'true',PROFESSIONAL_OPPORTUNITIES_ENABLED:'true',
  APPLICATION_DRAFTS_ENABLED:'true',PAID_SUBSCRIPTIONS_VERIFIED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const call=(account,{override={},id=postingId,method='GET',path='/api/profiles/application-draft'}={})=>{
  const url=new URL(path,local);url.searchParams.set('id',id);
  const headers={'CF-Connecting-IP':'192.0.2.10',Origin:'https://www.studiosb6l.com'};
  if(account)headers.Cookie=SESSION_COOKIE+'='+tokens[account];
  return worker.fetch(new Request(url,{headers,method}),{...env,...override});
 };
 return {sql,call,run,posting};
}

test('Worker route renders private editable draft with the two eligible paid plans and a moderated opportunity',async t=>{
 const f=await fixture(t);
 const before=f.sql.totalChanges;
 for(const plan of ['intermediate','business']){
  const r=await f.call(plan);
  assert.equal(r.status,200);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.match(r.headers.get('Content-Security-Policy'),/form-action 'none'/);
  const html=await r.text();
  for(const s of [/Direção de banda filarmónica/,/Banda Organizadora Teste/,/Maestrina Teste/,/Banda Teste/,/nada é enviado/,/<textarea id="message"/])assert.match(html,s);
  assert.doesNotMatch(html,/@invalid\.example|type="submit"/);
 }
 assert.equal(f.sql.totalChanges,before);
});

test('Worker route blocks PRO, unavailable consent, unapproved destinations and disabled flag; no send route exists',async t=>{
 const f=await fixture(t);
 assert.equal((await f.call(null)).status,401);
 assert.equal((await f.call('pro')).status,403);
 assert.equal((await f.call('business',{override:{PAID_SUBSCRIPTIONS_VERIFIED:'false'}})).status,403);
 assert.equal((await f.call('intermediate',{override:{APPLICATION_DRAFTS_ENABLED:'false'}})).status,403);
 assert.equal((await f.call('intermediate',{override:{PREVIEW_ISOLATED:'true'}})).status,503);
 assert.equal((await f.call('business',{method:'POST'})).status,405);
 assert.equal((await f.call('business',{method:'POST',path:'/api/profiles/application-send'})).status,404);
 f.run("UPDATE professional_entitlements SET revoked_at=? WHERE account_id='intermediate'",now);
 assert.equal((await f.call('intermediate')).status,403);
 f.run('UPDATE verified_professional_opportunities SET data=? WHERE id=?',
  JSON.stringify({...f.posting,submitted:{acceptReplies:false}}),postingId);
 assert.equal((await f.call('business')).status,404);
});

test('Intermediate-only flag grants review and sending eligibility only to verified paid Intermediate',async t=>{
 const f=await fixture(t);
 const override={APPLICATION_DRAFTS_ENABLED:'false',APPLICATION_SEND_ENABLED:'false',
  INTERMEDIATE_APPLICATIONS_ENABLED:'true',PRIVATE_INBOX_ENABLED:'true'};
 assert.equal((await f.call('intermediate',{override})).status,403,'legacy alone must not grant access');
 f.run('INSERT INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES (?,?,?,?)',
  'intermediate','b'.repeat(64),now-1000,now-1000);
 f.run('INSERT INTO payhip_admission_payments VALUES (?,?,?,NULL)','synthetic-intermediate-admission','intermediate',now-1000);
 f.run('INSERT INTO paid_subscription_entitlements VALUES (?,?,?,?,?,NULL)','intermediate','synthetic-intermediate-plan','MASTER_PRO',now-1000,deadline);
 const draft=await f.call('intermediate',{override});
 assert.equal(draft.status,200);
 assert.match(await draft.text(),/Autorizar e enviar/);
 assert.equal((await f.call('pro',{override})).status,403);
 assert.equal((await f.call('business',{override})).status,403);
 assert.equal((await f.call('business',{override,method:'POST',path:'/api/profiles/application-send'})).status,403);
 f.run("UPDATE paid_subscription_entitlements SET revoked_at=? WHERE account_id='intermediate'",now);
 assert.equal((await f.call('intermediate',{override})).status,403);
});
