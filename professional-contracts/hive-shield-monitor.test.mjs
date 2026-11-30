import test from 'node:test';
import assert from 'node:assert/strict';
import {createShieldMonitor,purgeExpiredIncidents} from './hive-shield-monitor.js';
test('disabled monitor never accesses storage',async()=>{
 const observe=createShieldMonitor({db:{prepare(){throw Error('unexpected write')}}});
 assert.deepEqual(await observe({verifiedAttack:true}),{mode:'disabled'});
});
test('normal request produces no audit write',async()=>{
 const observe=createShieldMonitor({enabled:true,db:{prepare(){throw Error('unexpected write')}}});
 assert.deepEqual(await observe({requestsInWindow:1,limit:10}),{mode:'observe',proposedAction:'allow'});
});
test('purge uses parameterized expiry cutoff',async()=>{
 let sql, cutoff;
 const db={prepare(s){sql=s;return {bind(v){cutoff=v;return {async run(){return {success:true}}}}}}};
 await purgeExpiredIncidents(db);
 assert.match(sql,/DELETE FROM hive_shield_incidents WHERE expires_at <= \?/);
 assert.ok(Number.isFinite(Date.parse(cutoff)));
});
