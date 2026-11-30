import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileSettlements} from './finance-reconciliation.mjs';
const r={verified:true,currency:'EUR',provider:'test',id:'1',grossCents:299,refundCents:0,feeCents:49};
test('net settlement excludes fees and refunds',()=>assert.deepEqual(reconcileSettlements([r,{...r,id:'2',refundCents:299}]),{status:'reconciled',grossCents:598,refundCents:299,feeCents:98,netCents:201,recordCount:2,executionAuthorized:false}));
test('reject duplicates and unverified or missing data',()=>{for(const records of [[],[r,r],[{...r,verified:false}],[{...r,currency:'USD'}],[{...r,feeCents:undefined}]])assert.equal(reconcileSettlements(records).status,'unavailable');});

import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readRecordedSettlements} from './finance-reconciliation.mjs';
import {financeOwnerPanel} from './finance-owner-panel.mjs';
test('real SQL aggregates the selected period, excludes no unverified records silently, and preserves negative net',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec(readFileSync(new URL('./finance-settlement-schema.sql',import.meta.url),'utf8'));
 const db={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)}}}}};
 const insert=sql.prepare('INSERT INTO hive_finance_settlements VALUES(?,?,?,?,?,?,?,?,?,?)');
 insert.run('fixture','one',1000,'EUR',299,299,49,1001,'fixture-1',1);
 insert.run('fixture','other-month',2000,'EUR',999,0,0,2001,'fixture-2',1);
 const result=await readRecordedSettlements(db,1000);
 assert.deepEqual(result,{status:'reconciled',grossCents:299,refundCents:299,feeCents:49,netCents:-49,recordCount:1,executionAuthorized:false});
 const html=await financeOwnerPanel({settlements:result}).text();
 assert.match(html,/-0,49/);
 insert.run('fixture','unverified',1000,'EUR',299,0,0,1001,'fixture-3',0);
 assert.deepEqual(await readRecordedSettlements(db,1000),{status:'unavailable'});
 assert.deepEqual(await readRecordedSettlements(db,3000),{status:'unavailable'});
 assert.throws(()=>insert.run('fixture','one',1000,'EUR',299,0,0,1001,'duplicate',1));
 assert.throws(()=>insert.run('fixture','negative',1000,'EUR',299,0,-1,1001,'invalid',1));
 }finally{sql.close();}
});
test('missing schema, failed reads and invalid aggregate amounts never become zero revenue',async()=>{
 for(const db of [null,{prepare(){throw Error('missing schema')}},{prepare:()=>({bind:()=>({first:async()=>({n:1,invalid:0,gross:Number.MAX_SAFE_INTEGER+1,refunds:0,fees:0})})})}])assert.deepEqual(await readRecordedSettlements(db,1000),{status:'unavailable'});
});
