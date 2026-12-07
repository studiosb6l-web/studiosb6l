import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SECTORS} from '../cloudflare/professional-profile-schema.mjs';
import {canPrepareApplication,buildApplicationDraft,applicationDraftPage} from '../cloudflare/application-draft.mjs';
const now=Date.parse('2026-12-03T17:00:00Z'),accountId='candidateA';
const posting={id:'direct:f43a9830-1f91-4adb-824a-26cb3871b081',ownerAccountId:'organizerA',
 direct:true,status:'verified',sourceAuthorized:true,public:true,submitted:{acceptReplies:true},
 expiresAt:now+86400000,title:'Audição para soprano'};
const profile={name:'Artista Teste',city:'Lisboa',country:'Portugal',bio:'Formação em ópera e canto coral.',
 website:'https://example.com/portfolio',email:'private@example.com',nationality:'private',password:'private'};
const ctx={accountId,recipient:'Organizador Teste',now};
test('PRO stays self-service while verified higher plans can prepare a draft',()=>{
 for(const level of ['pro','free','PRO_BUSINESS','owner'])assert.equal(canPrepareApplication(level,null),false);
 assert.equal(canPrepareApplication('master_pro',null),true);
 assert.equal(canPrepareApplication(null,{plan:'PRO_BUSINESS',paymentVerified:true}),true);
 assert.equal(canPrepareApplication(null,{plan:'MASTER_PRO',paymentVerified:true}),true);
 assert.equal(canPrepareApplication(null,{plan:'MASTER_PRO',paymentVerified:false}),false);
 assert.equal(canPrepareApplication(null,{plan:'PRO_BUSINESS',paymentVerified:false}),false);
 assert.equal(canPrepareApplication(null,{plan:'PRO',paymentVerified:true}),false);
});
test('draft only prefills expected fields and never changes the professional profile',()=>{
 const original=structuredClone(profile);const draft=buildApplicationDraft(posting,profile,ctx);
 assert.equal(draft.name,profile.name);assert.equal(draft.recipient,ctx.recipient);
 assert.equal(draft.experience,profile.bio);assert.equal(draft.message,'');
 for(const k of ['email','password','nationality','accountId','destinationUrl'])assert.ok(!(k in draft));
 draft.name='Edit on this application only';assert.deepEqual(profile,original);
});
test('only active, verified local opportunities that explicitly accept replies can be prepared',()=>{
 for(const patch of [{id:'external'},{public:false},{sourceAuthorized:false},{status:'pending'},{direct:false},{expiresAt:now},{ownerAccountId:accountId},{submitted:{acceptReplies:false}}])assert.equal(buildApplicationDraft({...posting,...patch},profile,ctx),null);
 assert.equal(buildApplicationDraft(posting,profile,{...ctx,recipient:''}),null);
});
test('review page is editable, escapes text and has no submit action or public cache',async()=>{
 const payload='</textarea><img src=x onerror=alert(1)>';
 const r=applicationDraftPage({...buildApplicationDraft(posting,profile,ctx),experience:payload});
 const html=await r.text();
 assert.match(html,/<textarea id="experience"/);assert.match(html,/&lt;\/textarea&gt;&lt;img/);
 assert.doesNotMatch(html,/<img|<form|<button[^>]+submit/);
 assert.match(html,/nada é enviado ao organizador/);
 assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 assert.match(r.headers.get('Content-Security-Policy'),/form-action 'none'/);
});
test('the draft entry point uses an existing authenticated session and refuses writes',()=>{
 const source=readFileSync(new URL('../cloudflare/professional-profiles-api.mjs',import.meta.url),'utf8');
 const at=source.indexOf("if(path==='/api/profiles/application-draft')");
 assert.ok(at>source.indexOf("const session=await resolveSession(request,env);if(!authorize(session,'profile:read'))"));
 const route=source.slice(at,source.indexOf("if(path==='/api/profiles/me'",at));
 assert.match(route,/request.method!=='GET'/);
 assert.match(route,/allowedDraft\(session.userId,env,now\)/);
 assert.match(route,/WHERE p.account_id=\? AND p.blocked=0/);
 assert.doesNotMatch(route,/\.run\(|\.batch\(|fetch\(/);
});

test('all supported professions use their own existing profile fields without exposing unknown fields',()=>{
 for(const [kind,sector] of Object.entries(SECTORS)){
  const fields=Object.fromEntries(sector.fields.map(x=>[x.id,x.type==='list'?['A','B']:'Example']));
  const draft=buildApplicationDraft(posting,{...profile,kind,details:{...fields,privateCode:'not allowed'}},ctx);
  assert.equal(draft.category,sector.label);
  assert.deepEqual(draft.details.map(x=>x.id),sector.fields.map(x=>x.id));
  assert.doesNotMatch(JSON.stringify(draft),/privateCode|not allowed/);
 }
 assert.equal(SECTORS.conductor.fields.some(f=>f.id==='ensembles'),true);
});
