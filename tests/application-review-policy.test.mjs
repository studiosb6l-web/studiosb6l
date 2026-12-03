import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeApplicationReview as review,authorizeApplicationReview as authorize,applicationReceipt} from '../cloudflare/application-review-policy.mjs';

const now=Date.parse('2026-12-03T17:00:00Z'),applicantId='synthetic-actor';
const target={opportunity:'Prova para papel secundário',organizer:'Organizador de teste',
 opportunityId:'synthetic-opportunity',destinationId:'synthetic-inbox',revision:'rev1',deadline:now+600000,
 acceptsAssistedSubmissions:true,fields:['name','message','sector_filmography'],
 categoryFields:['sector_filmography'],requiredFields:['name','sector_filmography']};
const edited={name:'Ator Teste',message:'Texto revisto',sector_filmography:'Projeto sintético'};
const ctx={applicantId,target,edited,now};
test('only allowlisted fields and organizer permission can enter review',async()=>{
 for(const patch of [{edited:{...edited,email:'private@example.com'}},{edited:{...edited,sector_filmography:''}},
  {target:{...target,acceptsAssistedSubmissions:false}},{target:{...target,deadline:now}},
  {target:{...target,fields:['name','message','nationality'],requiredFields:['name']}}]){
  assert.equal(await review({...ctx,...patch}),null);
 }
 const draft=await review(ctx);
 assert.deepEqual(draft.payload,[['name',edited.name],['message',edited.message],['sector_filmography',edited.sector_filmography]]);
});
test('review does not authorize submission until exact text and recipient are explicitly approved',async()=>{
 const saved=await review(ctx);
 for(const patch of [{approved:false},{approved:'true'},{applicantId:'other'},{edited:{...edited,message:'Mudou'}},
  {target:{...target,destinationId:'other-inbox'}},{target:{...target,revision:'rev2'}},
  {target:{...target,organizer:'Outro'}},{now:saved.expiresAt}]){
  assert.equal(await authorize({...ctx,review:saved,approved:true,...patch}),null);
 }
 assert.equal((await authorize({...ctx,review:saved,approved:true})).status,'authorized');
});
test('synthetic receiver creates one matching receipt across duplicate attempts',async()=>{
 const draft=await review(ctx);
 const auth=await authorize({...ctx,review:draft,approved:true});
 const ledger=new DatabaseSync(':memory:');
 ledger.exec('CREATE TABLE receipts(dedupe TEXT PRIMARY KEY, receipt TEXT NOT NULL)');
 const insert=ledger.prepare('INSERT INTO receipts(dedupe,receipt) VALUES (?,?) ON CONFLICT(dedupe) DO NOTHING');
 const receive=ledger.prepare('SELECT receipt FROM receipts WHERE dedupe=?');
 function syntheticReceiver(a){
  insert.run(a.dedupeKey,JSON.stringify({status:'accepted',destinationId:a.destinationId,
   opportunityId:a.opportunityId,dedupeKey:a.dedupeKey,reviewHash:a.reviewHash,receivedAt:now+1,receiptId:'test-receipt-1'}));
  return JSON.parse(receive.get(a.dedupeKey).receipt);
 }
 assert.equal(applicationReceipt(auth,null),null);
 assert.equal(applicationReceipt(auth,{...syntheticReceiver(auth),destinationId:'wrong'}),null);
 assert.equal(applicationReceipt(auth,{...syntheticReceiver(auth),status:'queued'}),null);
 assert.equal(applicationReceipt(auth,{...syntheticReceiver(auth),reviewHash:'wrong'}),null);
 assert.equal(applicationReceipt(auth,syntheticReceiver(auth)).reference,'test-receipt-1');
 assert.equal(ledger.prepare('SELECT count(*) AS total FROM receipts').get().total,1);
 ledger.close();
});
