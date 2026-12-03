import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {transmissionSessionCounts} from '../cloudflare/transmission-session-counts.mjs';
import {canReserveTransmission} from '../cloudflare/transmission-budget.mjs';

const day=(d,h=0)=>Date.UTC(2026,10,d,h);
test('counts distinct attended sessions separately from hosting and resets the monthly limit',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec('CREATE TABLE accounts(id TEXT PRIMARY KEY)');
  sql.exec(readFileSync(new URL('../cloudflare/transmission-schema.sql',import.meta.url),'utf8'));
  sql.exec("INSERT INTO accounts VALUES('student'),('teacher'),('guest')");
  const room=sql.prepare('INSERT INTO transmission_rooms VALUES(?,?,?,?,?,?)');
  const attend=sql.prepare('INSERT INTO transmission_attendance VALUES(?,?,?,?,?)');
  function add(id,time,host='teacher'){
   room.run(id,'provider-'+id,host,time,time+2100000,time+2100000);
   if(host==='teacher')attend.run(id+'-entry',id,'student',time,time+1800000);
  }
  add('old',day(3));add('old2',day(11));add('old3',day(24));add('week',day(30,8));
  attend.run('retry','week','student',day(30,8)+1900000,day(30,8)+2000000);
  add('hosted',day(30,11),'student');
  add('future',day(38,8));
  const db={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)}}}}};
  const get=now=>transmissionSessionCounts(db,'student',now);
  const can=(limits,now)=>canReserveTransmission({membership:{disabled:false,plan:'PRO_BUSINESS',paymentVerified:true,paidUntil:day(40)},role:'attendee',minutes:35,usedMinutes:0,reservedMinutes:0,...limits},now);
  assert.deepEqual(await get(day(30,9)),{monthlySessions:4,weeklySessions:1});
  assert.equal(can(await get(day(30,9)),day(30,9)),false);
  assert.deepEqual(await get(day(31)),{monthlySessions:0,weeklySessions:1});
  assert.equal(can(await get(day(31)),day(31)),true);
  assert.deepEqual(await get(day(37)),{monthlySessions:0,weeklySessions:0});
  assert.equal(can(await get(day(37)),day(37)),true);
  assert.deepEqual(await get(day(38,10)),{monthlySessions:1,weeklySessions:1});
 }finally{sql.close();}
});
test('no fallback to zero when storage does not report trusted counts',async()=>{
 await assert.rejects(transmissionSessionCounts(null,'student',day(30)));
 await assert.rejects(transmissionSessionCounts({prepare:()=>({bind:()=>({first:async()=>null})})},'student',day(30)));
});
