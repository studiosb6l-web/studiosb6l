import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildApplicationDraft,applicationDraftPage,canPrepareApplication} from '../cloudflare/application-draft.mjs';
import {makeApplicationReview,authorizeApplicationReview,applicationReceipt} from '../cloudflare/application-review-policy.mjs';

// This harness has no network adapter. Request/Response exercise the review contract
// with synthetic users and a local SQLite receiver, not the deployed Worker.
const base='https://application-test.invalid';
const at=Date.parse('2026-12-03T17:00:00Z');
const applicantId='synthetic-band-leader',otherId='synthetic-other-account';
const list={id:'direct:f43a9830-1f91-4adb-824a-26cb3871b081',ownerAccountId:'synthetic-organizer',
 title:'Direção de banda filarmónica',public:true,direct:true,status:'verified',
 sourceAuthorized:true,expiresAt:at+86400000,submitted:{acceptReplies:true}};
const profile=Object.freeze({name:'Maestrina Teste',kind:'conductor',city:'Lisboa',country:'Portugal',
 bio:'Direção de coro e banda.',details:Object.freeze({conducting:['Direção musical'],repertoire:'Música de concerto',ensembles:['Banda Teste']})});
const signedIn=request=>request.headers.get('x-fixture-session')==='registered-advanced';

function harness(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE reviews (id TEXT PRIMARY KEY, actor TEXT NOT NULL, snapshot TEXT NOT NULL); CREATE TABLE receipts (id TEXT PRIMARY KEY, receipt TEXT NOT NULL);');
 const target={opportunityId:list.id,destinationId:'synthetic-inbox',revision:'rev1',deadline:list.expiresAt,
  opportunity:list.title,organizer:'Organizador Teste',acceptsAssistedSubmissions:true,
  fields:['name','message','sector_ensembles'],categoryFields:['sector_ensembles'],requiredFields:['name','sector_ensembles']};
 let next=0,now=at;
 const json=(data,status=200)=>Response.json(data,{status});
 let receipts=0;
 const receiver=authorization=>{
  const statement=db.prepare('INSERT INTO receipts (id,receipt) VALUES (?,?) ON CONFLICT(id) DO NOTHING');
  const generated={status:'accepted',opportunityId:authorization.opportunityId,destinationId:authorization.destinationId,
   dedupeKey:authorization.dedupeKey,reviewHash:authorization.reviewHash,receivedAt:now,receiptId:'fixture-receipt'};
  receipts+=Number(statement.run(authorization.dedupeKey,JSON.stringify(generated)).changes);
  return JSON.parse(db.prepare('SELECT receipt FROM receipts WHERE id=?').get(authorization.dedupeKey).receipt);
 };
 async function deliver(request){
  const advanced=signedIn(request);
  if(!advanced&&request.headers.get('x-fixture-session')!=='registered-pro')return json({error:'login'},401);
  if(!canPrepareApplication(advanced?'master_pro':'pro',null))return json({error:'not available'},403);
  const p=new URL(request.url).pathname;
  const draft=buildApplicationDraft(list,profile,{accountId:applicantId,recipient:target.organizer,now});
  if(!draft)return json({error:'expired'},404);
  if(p==='/draft'&&request.method==='GET')return applicationDraftPage(draft);
  if(request.method!=='POST')return json({error:'method'},405);
  const body=await request.json();
  if(p==='/review'){
   const snapshot=await makeApplicationReview({applicantId,target,edited:body.edited,now});
   if(!snapshot)return json({error:'restage'},422);
   const id='review-'+ ++next;
   db.prepare('INSERT INTO reviews (id,actor,snapshot) VALUES (?,?,?)').run(id,applicantId,JSON.stringify(snapshot));
   return json({id,payload:snapshot.payload,organizer:snapshot.organizer,opportunity:snapshot.opportunity});
  }
  if(p==='/authorize'){
   const row=db.prepare('SELECT snapshot FROM reviews WHERE id=? AND actor=?').get(body.id,
    request.headers.get('x-fixture-other')?otherId:applicantId);
   if(!row)return json({error:'review missing'},404);
   const authorization=await authorizeApplicationReview({review:JSON.parse(row.snapshot),approved:body.approved,applicantId,target,edited:body.edited,now});
   if(!authorization)return json({error:'review changed or unauthorized'},409);
   const receipt=applicationReceipt(authorization,receiver(authorization));
   return receipt?json({simulation:true,receipt}):json({error:'receipt mismatch'},409);
  }
  return json({error:'missing path'},404);
 }
 const call=(path,body,{plan='registered-advanced',other=false}={})=>deliver(new Request(base+path,{
  method:body?'POST':'GET',headers:{'x-fixture-session':plan,...(other?{'x-fixture-other':'1'}:{})},
  ...(body?{body:JSON.stringify(body)}:{})
 }));
 return {call,db,target,setNow:t=>{now=t;},receipts:()=>receipts};
}

test('editable conductor draft to explicit authorization and one synthetic receipt via request boundary',async()=>{
 const h=harness();try{
  const result=await h.call('/draft');assert.equal(result.status,200);
  const page=await result.text();assert.match(page,/Banda Teste/);assert.match(page,/nada é enviado/);
  const edited={name:profile.name,message:'Mensagem editada antes de autorizar.',sector_ensembles:'Banda Editada'};
  const review=await (await h.call('/review',{edited})).json();
  assert.equal(review.organizer,'Organizador Teste');assert.ok(review.payload.some(([,v])=>v==='Banda Editada'));
  assert.equal((await h.call('/authorize',{id:review.id,edited,approved:false})).status,409);
  assert.equal((await h.call('/authorize',{id:review.id,edited:{...edited,message:'Mudou'},approved:true})).status,409);
  assert.equal(h.receipts(),0);
  const body={id:review.id,edited,approved:true};
  const got=await Promise.all([h.call('/authorize',body),h.call('/authorize',body)]);
  const receipts=await Promise.all(got.map(x=>x.json()));
  assert.deepEqual(receipts[0],receipts[1]);
  assert.equal(receipts[0].simulation,true);assert.equal(receipts[0].receipt.reference,'fixture-receipt');
  assert.equal(h.receipts(),1);assert.deepEqual(profile.details.ensembles,['Banda Teste']);
 }finally{h.db.close();}
});

test('PRO stays self-service and the simulator refuses other users, changed organizers and late consent',async()=>{
 const h=harness();try{
  assert.equal((await h.call('/draft',null,{plan:'registered-pro'})).status,403);
  const edited={name:profile.name,message:'Revisão',sector_ensembles:'Banda Teste'};
  const stage=await (await h.call('/review',{edited})).json();const body={id:stage.id,edited,approved:true};
  assert.equal((await h.call('/authorize',body,{other:true})).status,404);
  h.target.destinationId='different-organizer';assert.equal((await h.call('/authorize',body)).status,409);
  h.target.destinationId='synthetic-inbox';h.setNow(at+16*60*1000);
  assert.equal((await h.call('/authorize',body)).status,409);
  assert.equal(h.receipts(),0);
 }finally{h.db.close();}
});
