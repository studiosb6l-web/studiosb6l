import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {transmissionUsage} from '../cloudflare/transmission-usage.mjs';
test('host time is counted once and attendance is bounded by expiry and period',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
 sqlite.exec(`CREATE TABLE transmission_rooms(id TEXT,host_account_id TEXT,started_at INTEGER,expires_at INTEGER,closed_at INTEGER);
 CREATE TABLE transmission_attendance(transmission_id TEXT,account_id TEXT,joined_at INTEGER,left_at INTEGER);
 INSERT INTO transmission_rooms VALUES('r','host',0,2700000,NULL);
 INSERT INTO transmission_attendance VALUES('r','host',0,NULL),('r','student',600000,NULL);`);
 const db={prepare(sql){return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args)}}}}};
 assert.equal((await transmissionUsage(db,'host',0,3600000,360)).usedMinutes,45);
 assert.equal((await transmissionUsage(db,'student',0,3600000,180)).usedMinutes,35);
 assert.equal((await transmissionUsage(db,'host',1800000,3600000,360)).usedMinutes,15);
 sqlite.exec("UPDATE transmission_rooms SET closed_at=1200000");
 assert.equal((await transmissionUsage(db,'student',0,3600000,180)).usedMinutes,10);
 }finally{sqlite.close();}
});

test('staged room schema accepts 70 minutes and rejects longer sessions',()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec('CREATE TABLE accounts(id TEXT PRIMARY KEY)');
 sql.exec(readFileSync(new URL('../cloudflare/transmission-schema.sql',import.meta.url),'utf8'));
 sql.exec("INSERT INTO accounts VALUES('host')");
 const insert=sql.prepare('INSERT INTO transmission_rooms VALUES(?,?,?,?,?,NULL)');
 insert.run('room','provider-room','host',1000,4201000);
 sql.prepare('UPDATE transmission_rooms SET closed_at=expires_at').run();
 assert.throws(()=>insert.run('too-long','provider-too-long','host',1000,4201001));
 }finally{sql.close();}
});
