import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {planExport,consumeSQL,quotaDDL} from '../cloudflare/raio-x-export/quota.mjs';
const a='verified-owner',p=Date.UTC(2026,11,1),e=Date.UTC(2027,0,1),now=p+10;
const x={source:'verified_subscription',accountId:a,status:'active_paid',tier:'INTERMEDIATE',monthlyQuotaPeriodStart:p,monthlyQuotaPeriodEnd:e};
const check=(patch={},format='mp3',accountId=a,at=now,ambassadorActive=false)=>planExport({accountId,ambassadorActive,subscription:{...x,...patch},format,now:at});
test('only paid Intermédio MP3 and paid PRO BUSINESS WAV',()=>{
 assert.equal(check().ok,true);assert.equal(check({},'wav').ok,false);
 assert.equal(check({tier:'PRO_BUSINESS'}).ok,false);assert.equal(check({tier:'PRO_BUSINESS'},'wav').ok,true);
 for(const tier of ['VISITOR','PRO','AMBASSADOR','INSTITUTIONAL','STUDENT'])assert.equal(check({tier}).ok,false);
});
test('no ambassador bonus, cross-account, free trial, unpaid, expired or unknown quota period',()=>{
 for(const patch of [{source:'ambassador_grant'},{status:'trialing'},{status:'past_due'},{monthlyQuotaPeriodEnd:now},{monthlyQuotaPeriodStart:now+1},{monthlyQuotaPeriodStart:0}])assert.equal(check(patch).ok,false);
 assert.equal(check({},'mp3','another-user').ok,false);
 assert.equal(check({tier:'PRO_BUSINESS'},'wav',a,now,true).reason,'ambassador_blocked');
 assert.equal(check({},'mp3',a,now,true).reason,'ambassador_blocked');
 assert.equal(check({},'mp3',a,now,null).reason,'ambassador_status_unverified');
});
test('atomically limits a verified account to 10 across exchanges, then resets by verified cycle',()=>{
 const db=new DatabaseSync(':memory:');db.exec(quotaDDL);
 const q=db.prepare(consumeSQL);
 for(let i=1;i<=10;i++)assert.equal(q.get(a,p,e).used,i);
 assert.equal(q.get(a,p,e),undefined);
 assert.equal(q.get('another',p,e).used,1);
 assert.equal(q.get(a,e,Date.UTC(2027,1,1)).used,1);
 assert.deepEqual(db.prepare('pragma table_info(rx_export_quota)').all().map(row=>row.name),['account_id','period_start','period_end','used']);
});
