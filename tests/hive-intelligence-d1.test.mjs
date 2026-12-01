import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {recordReservedOutcome,readReservedOutcomes,reviewReservedIntelligence} from '../cloudflare/hive-intelligence-memory.mjs';
const now=1000000;
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const file of ['hive-quota-schema.sql','hive-intelligence-schema.sql'])sql.exec(readFileSync('cloudflare/'+file,'utf8'));
 sql.prepare('UPDATE hive_operational_control SET stopped=0').run();
 sql.prepare('INSERT INTO hive_quota_windows VALUES(?,?,?,?,?,?,?,?,?,?)').run('intelligence-d1','pilot',0,0,10000,7000,1,0,now,now+10000);
 const queries=[];
 const DB={prepare(q){return {bind(...args){queries.push({sql:q,args});return {async run(){return {success:true,meta:{changes:Number(sql.prepare(q).run(...args).changes)}}},async all(){return {success:true,results:sql.prepare(q).all(...args)}}}}}}};
 return {sql,queries,env:{DB,STOP_SERVICE:'false',INTELLIGENCE_MEMORY_ENABLED:'true',INTELLIGENCE_QUOTA_WINDOW:'pilot'}};
}
const evidence={id:'a'.repeat(64),agent:'artists',observedAt:now,success:true,verified:true,aggregateUseAllowed:true};
test('D1-compatible SQL persists deduplicated evidence and reserves every operation',async()=>{
 const {sql,env}=setup();
 assert.equal(await recordReservedOutcome(env,evidence,now),true);
 assert.equal(await recordReservedOutcome(env,evidence,now),false);
 assert.deepEqual(await readReservedOutcomes(env,now),[evidence]);
 assert.equal(sql.prepare('SELECT reserved FROM hive_quota_windows').get().reserved,2080);
 sql.close();
});
test('real quota SQL enforces ceiling and operational STOP without writing evidence',async()=>{
 const {sql,env}=setup();
 sql.prepare('UPDATE hive_quota_windows SET reserved=7000').run();
 assert.equal(await recordReservedOutcome(env,evidence,now),false);
 sql.prepare('UPDATE hive_quota_windows SET reserved=0').run();
 sql.prepare('UPDATE hive_operational_control SET stopped=1').run();
 assert.equal(await recordReservedOutcome(env,evidence,now),false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM hive_intelligence_outcomes').get().n,0);
 sql.close();
});
test('persistent snapshot reaches all sixteen advisory agents using stored evidence',async()=>{
 const {sql,env}=setup();
 await recordReservedOutcome(env,evidence,now);
 const result=await reviewReservedIntelligence(env,{verified:true,stopped:false,health:{verified:true,checks:[{id:'api',kind:'security',status:'healthy'}]},assessment:{ledger:{verified:true,stopped:false,netRevenueCents:0,freeCashCents:0,committedCents:0,spentCents:0},quota:{verified:true,stopped:false,used:0,limit:100}}},now);
 assert.equal(result.status,'advisory');assert.equal(result.agents.length,16);
 assert.equal(result.agents.find(a=>a.agent==='artists').samples,1);
 assert.equal(result.executionAuthorized,false);sql.close();
});

test('memory read remains bounded and avoids sorting the full timestamp cohort',async()=>{
 const {sql,queries,env}=setup();
 const insert=sql.prepare('INSERT INTO hive_intelligence_outcomes VALUES(?,?,?,?)');
 for(let i=0;i<1100;i++)insert.run(i.toString(16).padStart(64,'0'),'artists',now,1);
 const rows=await readReservedOutcomes(env,now);assert.equal(rows.length,1000);
 const query=queries.find(q=>q.sql.startsWith('SELECT id,agent'));
 const plan=sql.prepare('EXPLAIN QUERY PLAN '+query.sql).all(...query.args);
 assert.ok(plan.some(row=>row.detail.includes('hive_intelligence_outcomes_recent')));
 assert.ok(plan.every(row=>!row.detail.includes('TEMP B-TREE')));
 assert.equal(sql.prepare('SELECT reserved FROM hive_quota_windows').get().reserved,2048);
 sql.close();
});
