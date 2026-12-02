import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveArtistTrack} from '../cloudflare/artist-track-reservation.mjs';
test('invalid reservations never reach database',async()=>{
 const db={prepare(){throw Error('unexpected database access')}};
 for(const bytes of [0,-1,20000001,NaN])assert.equal(await reserveArtistTrack(db,{accountId:'a',limit:5},{id:'x',bytes,maxBytes:20000000}),false);
 assert.equal(await reserveArtistTrack(db,{accountId:'a',limit:50},{id:'x',bytes:10,maxBytes:100}),false);
 assert.equal(await reserveArtistTrack(db,{accountId:'a',limit:5},{id:'x',bytes:101,maxBytes:100}),false);
});
test('reservation binds trusted account and global byte ceiling',async()=>{
 let args,sql;
 const db={prepare(s){sql=s;return {bind(...a){args=a;return {run:async()=>({meta:{changes:1}})}}}}};
 assert.equal(await reserveArtistTrack(db,{accountId:'a',limit:49},{id:'x',bytes:20,maxBytes:100,now:1}),true);
 assert.deepEqual(args,['x','a',20,1,'a',49,80]);
 assert.match(sql,/COUNT/);assert.match(sql,/SUM/);
});
test('database refusal fails closed',async()=>{
 const db={prepare(){return {bind(){return {run:async()=>({meta:{changes:0}})}}}}};
 assert.equal(await reserveArtistTrack(db,{accountId:'a',limit:5},{id:'x',bytes:10,maxBytes:100}),false);
});
