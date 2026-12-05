import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {quotaDDL,consumeSQL} from '../cloudflare/raio-x-export/quota.mjs';
import {allowanceReceiptDDL,reserveMediaUseOnce} from '../cloudflare/raio-x-export/retry-safe-allowance.mjs';

const start=Date.UTC(2026,11,1),end=Date.UTC(2027,0,1),next=Date.UTC(2027,1,1);
const key=n=>'8defdf1d-1630-48f0-a4e6-'+String(n).padStart(12,'0');
const input=(action='studio_finalize',accountId='a',tier='PRO_BUSINESS',from=start,to=end)=>({
 action,now:from+500,accountId,ambassadorActive:false,
 ...(action==='rx'?{format:tier==='INTERMEDIATE'?'mp3':'wav'}:{}),
 subscription:{accountId,tier,source:'verified_subscription',status:'active_paid',monthlyQuotaPeriodStart:from,monthlyQuotaPeriodEnd:to}
});
function fixture(t) {
 const sql=new DatabaseSync(':memory:'); t.after(()=>sql.close());
 sql.exec(quotaDDL+';'+allowanceReceiptDDL);
 const d1={prepare(s){return {bind(...values){return {s,values}}}},async batch(stmts){
   sql.exec('BEGIN IMMEDIATE');
   try {
    const rows=stmts.map(({s,values})=>({success:true,results:sql.prepare(s).all(...values)}));
    sql.exec('COMMIT');return rows;
   } catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 return {sql,d1};
}
test('retry storms use one slot; ambiguous retries reuse the same authorized reservation',async t=>{
 const {sql,d1}=fixture(t);
 const results=await Promise.all(Array.from({length:14},()=>reserveMediaUseOnce(d1,input(),key(1))));
 assert.ok(results.every(x=>x.ok&&x.remaining===9));
 assert.equal(sql.prepare('SELECT count(*) n FROM media_use_receipts').get().n,1);
 assert.equal(sql.prepare('SELECT used FROM rx_export_quota').get().used,1);
});
test('both tools and old staged reservations consult the same hard limit',async t=>{
 const {sql,d1}=fixture(t);
 for(let i=0;i<2;i++)assert.ok(sql.prepare(consumeSQL).get('a',start,end));
 for(let i=0;i<7;i++)assert.ok((await reserveMediaUseOnce(d1,input(i%2?'rx':'studio_finalize'),key(i))).ok);
 const r=await Promise.all([20,21,22].map(n=>reserveMediaUseOnce(d1,input(),key(n))));
 assert.equal(r.filter(x=>x.ok).length,1);
 assert.equal(r.filter(x=>x.reason==='quota_exhausted').length,2);
 assert.equal((await reserveMediaUseOnce(d1,input(),key(0))).remaining,0);
 assert.equal(sql.prepare('SELECT used FROM rx_export_quota').get().used,10);
});
test('rejects action and period replay without consuming; permits independent users and new period IDs',async t=>{
 const {d1}=fixture(t);
 assert.ok((await reserveMediaUseOnce(d1,input(),key(1))).ok);
 assert.equal((await reserveMediaUseOnce(d1,input('rx'),key(1))).reason,'operation_mismatch');
 assert.ok((await reserveMediaUseOnce(d1,input('rx','b','INTERMEDIATE'),key(1))).ok);
 assert.equal((await reserveMediaUseOnce(d1,input('rx','a','PRO_BUSINESS',end,next),key(1))).reason,'operation_mismatch');
 assert.equal((await reserveMediaUseOnce(d1,input('rx','a','PRO_BUSINESS',end,next),key(2))).remaining,9);
});
test('rechecks entitlement before retries and never accepts a wrong format or unknown ambassador',async t=>{
 const {d1}=fixture(t);
 assert.ok((await reserveMediaUseOnce(d1,input(),key(1))).ok);
 assert.equal((await reserveMediaUseOnce(d1,{...input(),ambassadorActive:true},key(1))).reason,'ambassador_blocked');
 assert.equal((await reserveMediaUseOnce(d1,{...input(),ambassadorActive:undefined},key(1))).reason,'ambassador_status_unverified');
 assert.equal((await reserveMediaUseOnce(d1,{...input(),now:end},key(1))).reason,'monthly_quota_period_unverified');
 assert.equal((await reserveMediaUseOnce(d1,{...input('rx','a','INTERMEDIATE'),format:'wav'},key(1))).reason,'format_not_allowed');
 assert.equal((await reserveMediaUseOnce(d1,input(),'audio.wav')).reason,'invalid_operation_id');
});
test('integrity failure rolls back the quota and cannot service the request',async t=>{
 const {sql,d1}=fixture(t);
 sql.exec("CREATE TRIGGER prohibit_fixture_quota BEFORE INSERT ON rx_export_quota BEGIN SELECT RAISE(ABORT,'fixture error'); END");
 assert.equal((await reserveMediaUseOnce(d1,input(),key(1))).reason,'try_later');
 assert.equal(sql.prepare('SELECT count(*) n FROM media_use_receipts').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM rx_export_quota').get().n,0);
});
