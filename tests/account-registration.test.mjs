import test from 'node:test';
import assert from 'node:assert/strict';
import router from '../cloudflare/artists-api-entry.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {accountRegistration} from '../cloudflare/account-registration.mjs';
import {verifyPassword} from '../cloudflare/password-verifier.mjs';
function setup(){
 const sql=new DatabaseSync(':memory:');for(const p of ['001_sessions.sql','002_accounts.sql','003_account_onboarding.sql','004_account_email_verifications.sql','005_registration_email_budget.sql','006_payhip_admission.sql'])sql.exec(readFileSync('cloudflare/migrations/'+p,'utf8'));
 const DB={prepare(q){return{bind(...args){return{first:async()=>sql.prepare(q).get(...args),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const emails=[];const env={DB,EMAIL_BUDGET_VERIFIED:'true',EMAIL_FREE_DAILY_QUOTA:'300',EMAIL_DAILY_BUDGET:'20',LOGIN_ENABLED:'true',REGISTRATION_ENABLED:'true',ADMISSION_REFERENCE_SECRET:'fixture-secret-32-characters-long-value',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},PAYHIP_ACTIVATION_VERIFIED:'true',PAYHIP_WEBHOOK_API_KEY:'fixture-never-real-32-character-api-key',PAYHIP_ADMISSION_PRODUCT_KEY:'fixture',PAYHIP_ADMISSION_CHECKOUT_URL:'https://payhip.com/b/fixture',EMAIL_SERVICE:{fetch:async r=>{emails.push(await r.json());return new Response(null,{status:202});}}};return{env,sql,emails};
}
const payload={email:'fixture@invalid.example',password:'A secure test password 123',role:'artist',acceptTerms:true};
const req=(data=payload,path='/api/auth/register',origin='https://www.studiosb6l.com')=>new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(data)});
test('registration is unavailable unless email and payment dependencies are configured',async()=>{const{env}=setup();for(const patch of [{REGISTRATION_ENABLED:'false'},{ADMISSION_REFERENCE_SECRET:''},{EMAIL_SERVICE:undefined},{PAYHIP_WEBHOOK_API_KEY:''},{PAYHIP_ACTIVATION_VERIFIED:'false'},{PAYHIP_ADMISSION_CHECKOUT_URL:'https://evil.test/pay'},{AUTH_RATE_LIMIT:undefined}])assert.equal((await accountRegistration(req(),{...env,...patch})).status,503);});
test('registration hashes password and tokens, sends verification only, and does not activate account',async()=>{const{env,sql,emails}=setup();const r=await accountRegistration(req(),env);assert.equal(r.status,202);const body=await r.text();assert.equal(body.includes('checkoutUrl'),false);assert.equal(emails.length,1);const a=sql.prepare('SELECT * FROM accounts').get();assert.equal(a.verified,0);assert.notEqual(a.password_hash,payload.password);assert.equal(await verifyPassword(payload.password,a.password_hash),true);const token=emails[0].verificationUrl.split('#verify=')[1];assert.equal(token.length,43);assert.equal(JSON.stringify(a).includes(token),false);assert.equal(sql.prepare('SELECT token_hash FROM account_email_verifications').get().token_hash,createHash('sha256').update(token).digest('hex'));});
test('email confirmation is single use and returns checkout bound to the pending account, without granting access',async()=>{const{env,sql,emails}=setup();await accountRegistration(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];const verify=()=>accountRegistration(req({token},'/api/auth/verify-email'),env);const r=await verify();assert.equal(r.status,200);const d=await r.json();assert.equal(d.checkoutUrl,'https://payhip.com/b/fixture');assert.equal(d.sameEmailRequired,true);assert.equal(d.paymentProvider,'payhip');assert.equal(d.amount,299);assert.equal(d.currency,'eur');assert.ok(sql.prepare('SELECT email_verified_at FROM account_onboarding').get().email_verified_at);assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);assert.equal((await verify()).status,400);});
test('expired and invented confirmation tokens cannot verify email',async()=>{const{env,sql,emails}=setup();await accountRegistration(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];sql.exec('UPDATE account_email_verifications SET expires_at=0');for(const t of [token,'x'.repeat(43),'invalid'])assert.equal((await accountRegistration(req({token:t},'/api/auth/verify-email'),env)).status,400);assert.equal(sql.prepare('SELECT email_verified_at FROM account_onboarding').get().email_verified_at,null);});
test('existing email has generic response and cannot overwrite credentials or create another account',async()=>{const{env,sql,emails}=setup();await accountRegistration(req(),env);const original=sql.prepare('SELECT password_hash FROM accounts').get().password_hash;const r=await accountRegistration(req({...payload,password:'Different secure password'}),env);assert.equal(r.status,202);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,1);assert.equal(sql.prepare('SELECT password_hash FROM accounts').get().password_hash,original);assert.equal(emails.length,1);});
test('foreign origins, privilege escalation, absent consent and rate limits cannot create accounts',async()=>{const{env,sql}=setup();assert.equal((await accountRegistration(req(payload,undefined,'https://evil.test'),env)).status,403);for(const p of [{role:'owner'},{acceptTerms:false},{password:'short'},{email:'invalid'}])assert.equal((await accountRegistration(req({...payload,...p}),env)).status,400);assert.equal((await accountRegistration(req(),{...env,AUTH_RATE_LIMIT:{limit:async()=>({success:false})}})).status,429);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,0);});
test('oversized streams are rejected before account creation',async()=>{const{env,sql}=setup();assert.equal((await accountRegistration(req({...payload,padding:'x'.repeat(3000)}),env)).status,413);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,0);});
test('an email delivery failure can be retried with the same credentials without duplicating the account',async()=>{const{env,sql,emails}=setup();const sender=env.EMAIL_SERVICE;env.EMAIL_SERVICE={fetch:async()=>new Response(null,{status:503})};assert.equal((await accountRegistration(req(),env)).status,503);env.EMAIL_SERVICE=sender;assert.equal((await accountRegistration(req(),env)).status,202);assert.equal(emails.length,1);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,1);const token=emails[0].verificationUrl.split('#verify=')[1];assert.equal((await accountRegistration(req({token},'/api/auth/verify-email'),env)).status,200);});
test('offline full path: register, confirm email, Payhip paid via PayPal, then log in',async()=>{const{env,sql,emails}=setup();assert.equal((await router.fetch(req(),env)).status,202);const token=emails[0].verificationUrl.split('#verify=')[1];const confirmed=await router.fetch(req({token},'/api/auth/verify-email'),env);assert.equal(confirmed.status,200);assert.equal((await confirmed.json()).checkoutUrl,'https://payhip.com/b/fixture');const loginReq=()=>req({email:payload.email,password:payload.password},'/api/auth/login');assert.equal((await router.fetch(loginReq(),env)).status,401);const event={id:'order_fixture',type:'paid',email:payload.email,currency:'EUR',price:299,items:[{product_key:'fixture',quantity:'1'}],payment_type:'paypal',signature:createHash('sha256').update(env.PAYHIP_WEBHOOK_API_KEY).digest('hex')};assert.equal((await router.fetch(req(event,'/api/billing/payhip/webhook'),env)).status,200);assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,1);const logged=await router.fetch(loginReq(),env);assert.equal(logged.status,200);assert.match(logged.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Strict/);assert.equal((await logged.json()).user.role,'artist');});
test('an abandoned checkout can resume through a fresh email confirmation while retaining the same payment reference',async()=>{const{env,emails,sql}=setup();await accountRegistration(req(),env);const first=emails[0].verificationUrl.split('#verify=')[1];const confirmed=await accountRegistration(req({token:first},'/api/auth/verify-email'),env);const url=(await confirmed.json()).checkoutUrl;sql.exec('UPDATE account_email_send_locks SET available_after=0');assert.equal((await accountRegistration(req(),env)).status,202);assert.equal(emails.length,2);const next=emails[1].verificationUrl.split('#verify=')[1];assert.notEqual(first,next);const resumed=await accountRegistration(req({token:next},'/api/auth/verify-email'),env);assert.equal(resumed.status,200);assert.equal((await resumed.json()).checkoutUrl,url);assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);});
test('a pending account cannot receive a checkout recovery email with the wrong password',async()=>{const{env,emails}=setup();await accountRegistration(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];await accountRegistration(req({token},'/api/auth/verify-email'),env);assert.equal((await accountRegistration(req({...payload,password:'Someone elses secure password'}),env)).status,202);assert.equal(emails.length,1);});
test('rapid resend requests do not invalidate the delivered token or send more mail',async()=>{const{env,emails}=setup();await accountRegistration(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];assert.equal((await accountRegistration(req(),env)).status,202);assert.equal(emails.length,1);assert.equal((await accountRegistration(req({token},'/api/auth/verify-email'),env)).status,200);});
test('exhausted local email budget stops sends and does not activate accounts',async()=>{const{env,sql,emails}=setup();env.EMAIL_DAILY_BUDGET='1';await accountRegistration(req(),env);assert.equal(emails.length,1);assert.equal((await accountRegistration(req({...payload,email:'other@invalid.example'}),env)).status,503);assert.equal(emails.length,1);assert.equal(sql.prepare('SELECT SUM(verified) AS n FROM accounts').get().n,0);});
test('automatic full journey: email, verified payment, login, sector profile and live showcase without owner approval',async()=>{
 const{env,sql,emails}=setup();env.PROFESSIONAL_PROFILES_ENABLED='true';sql.exec(readFileSync('cloudflare/migrations/009_professional_profiles.sql','utf8'));
 const prepare=env.DB.prepare;env.DB.prepare=q=>{const s=prepare(q);s.all=async()=>({results:sql.prepare(q).all()});const bind=s.bind;s.bind=(...args)=>{const b=bind(...args);b.all=async()=>({results:sql.prepare(q).all(...args)});return b;};return s;};
 assert.equal((await router.fetch(req({...payload,area:'teacher'}),env)).status,202);assert.match(emails[0].verificationUrl,/\?area=teacher#verify=/);const confirmation=emails[0].verificationUrl.split('#verify=')[1];assert.equal((await router.fetch(req({token:confirmation},'/api/auth/verify-email'),env)).status,200);
 const event={id:'automated_full_journey',type:'paid',email:payload.email,currency:'EUR',price:299,items:[{product_key:'fixture',quantity:'1'}],signature:createHash('sha256').update(env.PAYHIP_WEBHOOK_API_KEY).digest('hex')};assert.equal((await router.fetch(req(event,'/api/billing/payhip/webhook'),env)).status,200);
 const logged=await router.fetch(req({email:payload.email,password:payload.password},'/api/auth/login'),env);assert.equal(logged.status,200);const cookie=logged.headers.get('Set-Cookie').split(';')[0];
 const profile={kind:'teacher',name:'Professor de teste',country:'Portugal',city:'Lisboa',bio:'Ensino profissional de piano para vários níveis de formação.',website:'https://example.com/',photoUrl:'https://example.com/teacher.jpg',services:['teaching'],seeking:[],workMode:'both',available:true,publishConsent:true,matchingConsent:true,showcaseConsent:true,photoRights:true,details:{instruments:['Piano'],levels:['Iniciação'],languages:['Português'],method:'Ensino individual'}};
 const request=new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/profiles/me',{method:'POST',headers:{Origin:'https://studiosb6l-artists-api.studiosb6l.workers.dev','CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({profile,revision:0})});const saved=await router.fetch(request,env);assert.equal(saved.status,200);assert.equal((await saved.json()).published,true);
 const feed=await router.fetch(new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/profiles/public?showcase=1',{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env);assert.equal(feed.status,200);const publicData=await feed.json();assert.equal(publicData.artists.length,1);assert.equal(publicData.artists[0].name,profile.name);assert.equal(sql.prepare("SELECT reviewer_id FROM professional_review_log WHERE decision='auto-publish'").get().reviewer_id,'system');
});

function inviteFixture(){
 const f=setup();f.env.AMBASSADOR_ENABLED='true';
 f.sql.exec(readFileSync('cloudflare/migrations/010_ambassador_sessions.sql','utf8'));
 const now=Date.now(),inviteToken='d'.repeat(64);
 f.sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('founder','owner@invalid.example','owner','fixture',1,0,now);
 f.sql.prepare('INSERT INTO ambassador_invites(id,token_hash,email,issuer_id,sectors_json,created_at,expires_at) VALUES(?,?,?,?,?,?,?)').run('invite-fixture',createHash('sha256').update(inviteToken).digest('hex'),payload.email,'founder','["teacher"]',now,now+600000);
 return {...f,inviteToken};
}
test('new ambassador receives a cross-device invitation confirmation and activates without payment',async()=>{
 const {env,sql,emails,inviteToken}=inviteFixture();
 assert.equal((await router.fetch(req({...payload,inviteToken}),env)).status,202);
 const url=new URL(emails[0].verificationUrl),fragment=new URLSearchParams(url.hash.slice(1));
 assert.equal(url.origin,'https://studiosb6l-artists-api.studiosb6l.workers.dev');
 assert.equal(url.pathname,'/conta/');assert.equal(fragment.get('invite'),inviteToken);
 const verified=await router.fetch(req({token:fragment.get('verify'),inviteToken:fragment.get('invite')},'/api/auth/verify-email'),env);
 const result=await verified.json();assert.equal(verified.status,200);assert.equal(result.ambassadorActive,true);assert.equal(result.amount,0);assert.equal(result.checkoutUrl,undefined);
 const account=sql.prepare('SELECT id,verified FROM accounts WHERE email=?').get(payload.email);assert.equal(account.verified,1);
 assert.equal(sql.prepare('SELECT paid_at FROM account_onboarding WHERE account_id=?').get(account.id).paid_at,null);
 const logged=await router.fetch(req({email:payload.email,password:payload.password},'/api/auth/login'),env);assert.equal(logged.status,200);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM payhip_admission_payments').get().n,0);
});
test('wrong-email, expired, revoked and invalid invitation requests send no email and create no account',async()=>{
 for(const mode of ['email','expired','revoked','invalid','disabled']){
  const {env,sql,emails,inviteToken}=inviteFixture();
  if(mode==='email')sql.prepare('UPDATE ambassador_invites SET email=?').run('different@invalid.example');
  if(mode==='expired')sql.prepare('UPDATE ambassador_invites SET created_at=?,expires_at=?').run(Date.now()-2000,Date.now()-1000);
  if(mode==='revoked')sql.prepare('UPDATE ambassador_invites SET revoked_at=?').run(Date.now());
  if(mode==='disabled')env.AMBASSADOR_ENABLED='false';
  assert.equal((await router.fetch(req({...payload,inviteToken:mode==='invalid'?'invalid':inviteToken}),env)).status,202);
  assert.equal(emails.length,0);assert.equal(sql.prepare('SELECT COUNT(*) n FROM accounts WHERE email=?').get(payload.email).n,0);
 }
});
test('revocation after confirmation email prevents free activation and never opens paid checkout',async()=>{
 const {env,sql,emails,inviteToken}=inviteFixture();await router.fetch(req({...payload,inviteToken}),env);
 const token=new URLSearchParams(new URL(emails[0].verificationUrl).hash.slice(1)).get('verify');
 sql.prepare('UPDATE ambassador_invites SET revoked_at=?').run(Date.now());
 const result=await(await router.fetch(req({token,inviteToken},'/api/auth/verify-email'),env)).json();
 assert.equal(result.ambassadorActive,false);assert.equal(result.checkoutUrl,undefined);
 assert.equal(sql.prepare('SELECT verified FROM accounts WHERE email=?').get(payload.email).verified,0);
});

function visitorFixture(){const f=setup();f.sql.exec('BEGIN');f.sql.exec(readFileSync('cloudflare/migrations/013_visitor_accounts.sql','utf8'));f.sql.exec('COMMIT');f.env.VISITOR_ENABLED='true';return f;}
test('free VISITOR journey: email verification, login and no checkout or payment privilege',async()=>{
 const {env,sql,emails}=visitorFixture();env.REGISTRATION_ENABLED='false';delete env.ADMISSION_REFERENCE_SECRET;delete env.PAYHIP_WEBHOOK_API_KEY;
 const input={...payload,role:'visitor'};
 assert.equal((await router.fetch(req(input),env)).status,202);
 assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);
 const token=emails[0].verificationUrl.split('#verify=')[1];
 const result=await router.fetch(req({token},'/api/auth/verify-email'),env),data=await result.json();
 assert.equal(result.status,200);assert.equal(data.visitorActive,true);assert.equal(data.amount,0);assert.equal(data.checkoutUrl,undefined);
 assert.equal(sql.prepare('SELECT paid_at FROM account_onboarding').get().paid_at,null);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM payhip_admission_payments').get().n,0);
 const logged=await router.fetch(req({email:payload.email,password:payload.password},'/api/auth/login'),env);
 assert.equal(logged.status,200);assert.equal((await logged.clone().json()).user.role,'visitor');
 const cookie=logged.headers.get('Set-Cookie').split(';')[0];
 const session=new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/auth/session',{headers:{Cookie:cookie}});
 assert.equal((await(await router.fetch(session,env)).json()).user.role,'visitor');
 env.PROFESSIONAL_PROFILES_ENABLED='true';
 const profile=new Request('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/profiles/me',{headers:{Cookie:cookie,Origin:'https://www.studiosb6l.com','CF-Connecting-IP':'192.0.2.1'}});
 assert.equal((await router.fetch(profile,env)).status,401);
 assert.equal((await router.fetch(req({token},'/api/auth/verify-email'),env)).status,400);
});
test('visitor rollout and verification fail closed when disabled or mixed with invitations',async()=>{
 for(const mode of ['off','invite']){const{env,sql,emails}=visitorFixture();if(mode==='off')env.VISITOR_ENABLED='false';const response=await router.fetch(req({...payload,role:'visitor',...(mode==='invite'?{inviteToken:'d'.repeat(64)}:{})}),env);assert.equal(response.status,503);assert.equal(emails.length,0);assert.equal(sql.prepare('SELECT COUNT(*) n FROM accounts').get().n,0);}
 const{env,sql,emails}=visitorFixture();await router.fetch(req({...payload,role:'visitor'}),env);const token=emails[0].verificationUrl.split('#verify=')[1];env.VISITOR_ENABLED='false';assert.equal((await router.fetch(req({token},'/api/auth/verify-email'),env)).status,503);assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);assert.equal(sql.prepare('SELECT consumed_at FROM account_email_verifications').get().consumed_at,null);
});
test('free enrollment cannot convert a pending professional account or activate it without payment',async()=>{
 const {env,sql,emails}=visitorFixture();await router.fetch(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];
 assert.equal((await router.fetch(req({...payload,role:'visitor'}),env)).status,202);assert.equal(emails.length,1);
 const d=await(await router.fetch(req({token,role:'visitor',visitorActive:true},'/api/auth/verify-email'),env)).json();assert.equal(d.visitorActive,undefined);assert.equal(d.amount,299);assert.equal(sql.prepare('SELECT role,verified FROM accounts').get().role,'artist');assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);
});
test('visitor migration preserves accounts, sessions and referencing records with foreign keys enforced',()=>{
 const {sql}=setup();sql.exec('PRAGMA foreign_keys=ON');const now=Date.now();
 sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('preserved','preserved@invalid.example','artist','hash-preserved',1,0,now);
 sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)').run('a'.repeat(64),'preserved','artist',1,0,0,now+60000);
 sql.prepare('INSERT INTO account_onboarding(account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES(?,?,?,?)').run('preserved','b'.repeat(64),now,now);
 sql.exec(readFileSync('cloudflare/migrations/009_professional_profiles.sql','utf8'));
 sql.prepare('INSERT INTO professional_profiles(id,account_id,kind,data,submission_id,updated_at) VALUES(?,?,?,?,?,?)').run('profile-preserved','preserved','musician','{}','nonce',now);
 const names=['accounts','sessions','account_onboarding','professional_profiles'];const before=names.map(n=>sql.prepare('SELECT * FROM '+n).all());
 sql.exec('BEGIN');sql.exec(readFileSync('cloudflare/migrations/013_visitor_accounts.sql','utf8'));sql.exec('COMMIT');
 assert.deepEqual(names.map(n=>sql.prepare('SELECT * FROM '+n).all()),before);assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);
 sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('visitor','visitor@invalid.example','visitor','hash',0,0,now);
 assert.throws(()=>sql.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('hacker','hacker@invalid.example','admin','hash',0,0,now));
});

test('confirmed professional can resume after closing the confirmation page, without payment or another email',async()=>{
 const{env,sql,emails}=setup();await router.fetch(req(),env);const token=emails[0].verificationUrl.split('#verify=')[1];
 const credentials={email:payload.email,password:payload.password};
 const resume=(data=credentials,origin)=>router.fetch(req(data,'/api/auth/resume-admission',origin),env);
 assert.equal((await resume()).status,401);
 await router.fetch(req({token},'/api/auth/verify-email'),env);
 assert.equal((await router.fetch(req({token},'/api/auth/verify-email'),env)).status,400);
 for(const d of [{...credentials,password:'Not the correct password'},{...credentials,email:'another@invalid.example'},{...credentials,role:'owner'}]){
  const r=await resume(d);assert.equal(r.status,401);assert.doesNotMatch(await r.text(),/checkoutUrl/);
 }
 assert.equal((await resume(credentials,'https://evil.test')).status,403);
 const r=await resume();assert.equal(r.status,200);assert.equal(r.headers.get('Set-Cookie'),null);
 assert.equal((await r.json()).checkoutUrl,'https://payhip.com/b/fixture');assert.equal(emails.length,1);
 assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM payhip_admission_payments').get().n,0);
 const notice={id:'resume_test_payment',type:'paid',email:payload.email,currency:'EUR',price:299,items:[{product_key:'fixture',quantity:'1'}],signature:createHash('sha256').update(env.PAYHIP_WEBHOOK_API_KEY).digest('hex')};
 assert.equal((await router.fetch(req(notice,'/api/billing/payhip/webhook'),env)).status,200);
 const done=await resume();assert.equal(done.status,200);const body=await done.json();assert.equal(body.admissionActive,true);assert.equal(body.checkoutUrl,undefined);
 sql.exec('UPDATE account_onboarding SET revoked_at=1');
 assert.equal((await resume()).status,401);
});

test('trial signup verifies across devices, then existing login exposes one credit with no checkout',async()=>{
 const {env,sql,emails}=visitorFixture();
 sql.exec(readFileSync('cloudflare/migrations/029_stems_trial.sql','utf8'));
 env.STEMS_TRIAL_ENABLED='true';env.REGISTRATION_ENABLED='false';
 delete env.ADMISSION_REFERENCE_SECRET;delete env.PAYHIP_WEBHOOK_API_KEY;
 const form={...payload,role:'visitor',flow:'stems_trial',name:'Conta de ensaio',flow_lang:'pt',returnTo:'https://example.test/never'};
 assert.equal((await router.fetch(req({...form,name:''}),env)).status,400);
 assert.equal((await router.fetch(req(form),env)).status,202);
 assert.equal(sql.prepare('SELECT display_name,trial_credits FROM stems_trial_accounts').get().display_name,'Conta de ensaio');
 assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);
 const url=new URL(emails[0].verificationUrl);
 assert.equal(url.origin,'https://www.studiosb6l.com');assert.equal(url.pathname,'/conta/');
 assert.equal(url.search,'?flow=stems_trial&lang=pt');
 const token=new URLSearchParams(url.hash.slice(1)).get('verify');
 const verified=await router.fetch(req({token,flow:'stems_trial'},'/api/auth/verify-email'),env);
 assert.equal(verified.status,200);assert.equal(verified.headers.get('Set-Cookie'),null);
 const data=await verified.json();assert.equal(data.flow,'stems_trial');assert.equal(data.amount,0);assert.equal(data.checkoutUrl,undefined);
 assert.equal((await router.fetch(req({token,flow:'stems_trial'},'/api/auth/verify-email'),env)).status,400);
 const login=await router.fetch(req({email:payload.email,password:payload.password},'/api/auth/login'),env);
 assert.equal(login.status,200);
 const cookie=login.headers.get('Set-Cookie').split(';')[0];
 const status=await router.fetch(new Request(url.origin.replace('www.studiosb6l.com','studiosb6l-artists-api.studiosb6l.workers.dev')+'/api/stems/trial/status',
   {headers:{Cookie:cookie,'CF-Connecting-IP':'192.0.2.1'}}),env);
 assert.equal(status.status,200);const info=await status.json();assert.equal(info.trial_credits,1);assert.equal(info.enabled,false);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM payhip_admission_payments').get().n,0);
});


function freeAdmissionPilot(){
 const f=visitorFixture();
 f.sql.exec(readFileSync('cloudflare/migrations/029_stems_trial.sql','utf8'));
 f.env.STEMS_TRIAL_ENABLED='true';f.env.STEMS_TRIAL_FREE_ADMISSION='true';
 return f;
}
test('free admission sandbox normalizes professional choices and issues no checkout, even with Payhip configured',async()=>{
 const {env,sql,emails}=freeAdmissionPilot();
 assert.equal((await router.fetch(req({...payload,role:'owner'}),env)).status,400);
 assert.equal((await router.fetch(req({...payload,role:'producer',name:'Conta profissional',area:'teacher',flow_lang:'pt',returnTo:'https://example.test/never'}),env)).status,202);
 assert.equal(sql.prepare('SELECT role,verified FROM accounts').get().role,'visitor');
 assert.equal(sql.prepare('SELECT verified FROM accounts').get().verified,0);
 const url=new URL(emails[0].verificationUrl);
 assert.equal(url.origin,'https://www.studiosb6l.com');assert.equal(url.searchParams.get('flow'),'stems_trial');
 assert.equal(url.searchParams.get('area'),'teacher');assert.equal(url.searchParams.has('returnTo'),false);
 const token=new URLSearchParams(url.hash.slice(1)).get('verify');
 const response=await router.fetch(req({token,role:'producer',checkoutUrl:'https://example.test/never'},'/api/auth/verify-email'),env);
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{success:true,emailVerified:true,visitorActive:true,amount:0,flow:'stems_trial'});
 assert.equal(sql.prepare('SELECT trial_credits FROM stems_trial_accounts').get().trial_credits,1);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM payhip_admission_payments').get().n,0);
});
test('pilot disables direct paid resume and protects a previously issued paid email token without consuming it',async()=>{
 const {env,sql,emails}=freeAdmissionPilot();
 env.STEMS_TRIAL_FREE_ADMISSION='false';
 assert.equal((await router.fetch(req(),env)).status,202);
 const token=new URLSearchParams(new URL(emails[0].verificationUrl).hash.slice(1)).get('verify');
 env.STEMS_TRIAL_FREE_ADMISSION='true';
 const credentials={email:payload.email,password:payload.password};
 for(const [data,path] of [[credentials,'/api/auth/resume-admission'],[{token},'/api/auth/verify-email']]){
  const res=await router.fetch(req(data,path),env);assert.equal(res.status,403);
  const out=await res.json();assert.equal(out.code,'ADMISSION_NOT_REQUIRED');assert.equal(out.checkoutUrl,undefined);
 }
 assert.equal(sql.prepare('SELECT consumed_at FROM account_email_verifications').get().consumed_at,null);
 assert.equal(sql.prepare('SELECT role,verified FROM accounts').get().role,'artist');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM stems_trial_accounts').get().n,0);
 env.STEMS_TRIAL_FREE_ADMISSION='false';
 const normal=await router.fetch(req({token},'/api/auth/verify-email'),env);
 assert.equal(normal.status,200);assert.equal((await normal.json()).amount,299);
});
test('free pilot stays fail-closed when no-card verification is unavailable',async()=>{
 for(const flag of ['VISITOR_ENABLED','STEMS_TRIAL_ENABLED']){
  const {env,sql}=freeAdmissionPilot();env[flag]='false';
  for(const path of ['/api/auth/register','/api/auth/resume-admission']){
   const result=await router.fetch(req(payload,path),env);assert.equal(result.status,503);
   assert.equal((await result.json()).checkoutUrl,undefined);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM accounts').get().n,0);
 }
});
