import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {persistRecurringEntitlement} from '../cloudflare/recurring-entitlement-reconcile.mjs';
import {loadPaidMembership} from '../cloudflare/paid-subscription-store.mjs';

const start = Date.UTC(2026,11,4), end=start+30*86400000, accountId='b6l-sandbox-fixture-01';
const mockPrice={id:'price_fixture',active:true,currency:'eur',type:'recurring',unit_amount:1499,recurring:{interval:'month',interval_count:1}};
const mapping={price_fixture:{plan:'PRO_BUSINESS',interval:'month'}};
const snapshot={accountId,subscriptionId:'sub_lifecycle_fixture',observedAt:start+1,paidUntil:end,price:mockPrice,status:'active',invoicePaid:true,admissionVerified:true};
async function isolated(run) {
 const db=new DatabaseSync(':memory:');
 try {
  db.exec('PRAGMA foreign_keys=ON');
  for(const path of ['migrations/001_sessions.sql','migrations/002_accounts.sql','migrations/003_account_onboarding.sql','migrations/006_payhip_admission.sql','paid-subscription-schema.sql']){
   db.exec(readFileSync(new URL('../cloudflare/'+path,import.meta.url),'utf8'));
  }
  db.prepare("INSERT INTO accounts VALUES(?,'fixture@b6l.invalid','artist','NOT_A_LOGIN_PASSWORD',1,0,?)").run(accountId,start);
  db.prepare('INSERT INTO account_onboarding(account_id,checkout_reference_hash,email_verified_at,paid_at) VALUES(?,?,?,?)').run(accountId,'1'.repeat(64),start,start);
  db.prepare("INSERT INTO payhip_admission_payments(transaction_id,account_id,paid_at) VALUES('qa',?,?)").run(accountId,start);
  const D1={prepare(query){return {bind(...args){const s=db.prepare(query);return {first:async()=>s.get(...args),run:async()=>({meta:{changes:Number(s.run(...args).changes)}})};}};}};
  const get=(now,env={})=>loadPaidMembership(accountId,{DB:D1,PAID_SUBSCRIPTIONS_VERIFIED:'true',...env},now);
  const write=(s,now)=>persistRecurringEntitlement(D1,{...snapshot,...s},mapping,now);
  await run({get,write,db});
 } finally {db.close();}
}
test('paid membership ends at the exact paid-through time unless renewed',()=>isolated(async({get,write})=>{
 assert.equal(await write({},start+1),true);
 assert.equal((await get(end-1)).plan,'PRO_BUSINESS');
 assert.equal(await get(end),null);
 assert.equal(await write({observedAt:end,paidUntil:end+86400000},end),true);
 assert.equal((await get(end)).paidUntil,end+86400000);
 assert.equal(await get(end,{PAID_SUBSCRIPTIONS_VERIFIED:'false'}),null);
}));
for(const status of ['canceled','unpaid','refunded'])test(status+' revokes access and a stale proof does not reopen it',()=>isolated(async({get,write})=>{
 assert.equal(await write({},start+1),true);
 assert.equal(await write({status,observedAt:start+2},start+2),true);
 assert.equal(await get(start+2),null);
 assert.equal(await write({},start+3),false);
 assert.equal(await get(start+3),null);
}));
test('a refund recorded first blocks late delivery of older payment proof',()=>isolated(async({get,write})=>{
 assert.equal(await write({status:'refunded',observedAt:start+10},start+10),true);
 assert.equal(await write({},start+20),false);
 assert.equal(await get(start+20),null);
}));
