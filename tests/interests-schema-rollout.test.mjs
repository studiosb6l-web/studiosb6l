import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {validateInterestSchema} from '../scripts/interests-schema-rollout.mjs';
const migration=fs.readFileSync(new URL('../cloudflare/migrations/012_interest_preferences.sql',import.meta.url),'utf8');
const rows=db=>db.prepare('SELECT name,type,tbl_name,sql FROM sqlite_master').all();
test('interest rollout accepts absent, partial and already-applied SQLite schema',()=>{
 const db=new DatabaseSync(':memory:');
 assert.equal(validateInterestSchema(rows(db)).length,3);
 const first=migration.match(/CREATE TABLE[\s\S]*?;/)[0];db.exec(first);
 assert.equal(validateInterestSchema(rows(db)).length,2);
 db.exec(migration);assert.deepEqual(validateInterestSchema(rows(db)),[]);
 db.exec(migration);assert.deepEqual(validateInterestSchema(rows(db)),[]);
 db.close();
});
test('interest rollout rejects schema drift and unreviewed side effects before mutation',()=>{
 for(const change of [
  "ALTER TABLE account_interest_preferences ADD COLUMN unreviewed TEXT",
  "CREATE INDEX unreviewed ON account_interest_preferences(updated_at)",
  "CREATE TRIGGER unreviewed AFTER DELETE ON account_interest_preferences BEGIN DELETE FROM interest_write_budget; END"
 ]){
  const db=new DatabaseSync(':memory:');db.exec(migration);db.exec(change);
  assert.throws(()=>validateInterestSchema(rows(db)),/Unknown interest schema/);db.close();
 }
 assert.throws(()=>validateInterestSchema(null));
});
