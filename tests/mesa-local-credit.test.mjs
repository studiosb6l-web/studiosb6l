import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {localTrialCredit} from '../cloudflare/stems/local-trial/credit.mjs';

test('only one credit is recorded; GET leaves no row and the same request is idempotent',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER); INSERT INTO accounts VALUES('v1','visitor',1,0); INSERT INTO accounts VALUES('v2','visitor',0,0);");
  sql.exec(readFileSync(new URL('../cloudflare/migrations/031_mesa_local_trial_consumptions.sql',import.meta.url),'utf8'));
  const mockDb={
   prepare(q){
    return {bind(...params){
     return {
      first:async()=>sql.prepare(q).get(...params),
      run:async()=>({meta:{changes:Number(sql.prepare(q).run(...params).changes)}})
     };
    }};
   }
  };
  const accountOrigin='https://account.invalid';
  const env={STEMS_LOCAL_TRIAL_ENABLED:'true',DB:mockDb};
  let uid='v1';
  const deps={accountOrigin,resolveSession:async()=>({userId:uid,role:'visitor'}),checkLimit:async()=>true};
  const get=()=>localTrialCredit(new Request(accountOrigin+'/api/stems/local-trial/status'),env,deps);
  const post=(id,body)=>localTrialCredit(new Request(accountOrigin+'/api/stems/local-trial/consume',{method:'POST',headers:{Origin:accountOrigin,'X-B6L-Trial-Request':id},...(body?{body}:{})}),env,deps);
  assert.deepEqual(await(await get()).json(),{available:true});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM stems_local_trial_consumptions').get().n,0);
  assert.equal((await post(randomUUID(),new Blob(['dummy-not-audio']))).status,400);
  uid='v2';
  assert.equal((await post(randomUUID())).status,403);
  uid='v1';
  const id=randomUUID(),other=randomUUID(),both=await Promise.all([post(id),post(other)]);
  assert.deepEqual(both.map(r=>r.status),[200,409]);
  assert.equal((await post(id)).status,200);
  assert.deepEqual(await(await get()).json(),{available:false});
  const rows=sql.prepare('SELECT * FROM stems_local_trial_consumptions').all();
  assert.equal(rows.length,1);
  assert.deepEqual(Object.keys(rows[0]),['account_id','consumed_at','request_id']);
 }finally{sql.close();}
});
