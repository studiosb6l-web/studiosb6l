import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {validateVisitorSchema} from '../scripts/visitor-schema-guard.mjs';
const baselines=Object.fromEntries([['accounts','002_accounts.sql'],['sessions','001_sessions.sql']].map(([table,file])=>[table,readFileSync('cloudflare/migrations/'+file,'utf8').match(new RegExp('CREATE TABLE IF NOT EXISTS '+table+' \\([\\s\\S]*?\\);'))[0]]));
function fixture(){const sql=new DatabaseSync(':memory:');for(const file of ['001_sessions.sql','002_accounts.sql'])sql.exec(readFileSync('cloudflare/migrations/'+file,'utf8'));return sql;}
const schema=sql=>sql.prepare("SELECT name,type,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all();
test('guard accepts only the known old or fully migrated quoted schemas',()=>{
 const sql=fixture();assert.equal(validateVisitorSchema(schema(sql),baselines),true);
 sql.exec('BEGIN');sql.exec(readFileSync('cloudflare/migrations/013_visitor_accounts.sql','utf8'));sql.exec('COMMIT');assert.equal(validateVisitorSchema(schema(sql),baselines),false);
 sql.exec("CREATE TABLE preferences(account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE)");assert.equal(validateVisitorSchema(schema(sql),baselines),false);
});
test('unknown columns, account indexes, triggers, cascading actions and mixed role schemas stop rollout',()=>{
 for(const change of ["ALTER TABLE accounts ADD COLUMN unexpected TEXT","CREATE INDEX surprise ON accounts(email)","CREATE TRIGGER surprise AFTER UPDATE ON accounts BEGIN SELECT 1; END","CREATE TABLE dangerous(id TEXT REFERENCES accounts(id) ON DELETE CASCADE)"]){const sql=fixture();sql.exec(change);assert.throws(()=>validateVisitorSchema(schema(sql),baselines));}
 const sql=fixture(),rows=schema(sql);rows.find(r=>r.name==='accounts').sql=rows.find(r=>r.name==='accounts').sql.replace("'student','owner'","'student','visitor','owner'");assert.throws(()=>validateVisitorSchema(rows,baselines));
});
