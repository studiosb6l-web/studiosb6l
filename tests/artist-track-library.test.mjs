import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {validArtistMp3} from '../cloudflare/artist-mp3-validation.mjs';
import {artistTrackUpload} from '../cloudflare/artist-track-upload.mjs';
import {artistTracksApi} from '../cloudflare/artist-tracks-api.mjs';
import {reserveArtistTrack} from '../cloudflare/artist-track-reservation.mjs';
import {reserveArtistTrackOperation} from '../cloudflare/artist-track-budget.mjs';
import worker from '../cloudflare/artists-api-entry.mjs';
const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const id='11111111-1111-4111-8111-111111111111';
function mp3(){const d=new Uint8Array(834);for(const n of [0,417])d.set([255,251,144,0],n);return d;}
function setup(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,role TEXT,verified INTEGER,disabled INTEGER); CREATE TABLE professional_profiles(id TEXT, account_id TEXT,blocked INTEGER);');
 sqlite.exec(fs.readFileSync(new URL('../cloudflare/migrations/015_artist_track_reservations.sql',import.meta.url),'utf8'));
 sqlite.exec("INSERT INTO accounts VALUES('alice','artist',1,0),('bob','artist',1,0); INSERT INTO professional_profiles VALUES('pa','alice',0),('pb','bob',0)");
 const db={prepare(sql){return {bind(...args){
  const statement=sqlite.prepare(sql);
  return {first:async()=>statement.get(...args)||null,all:async()=>({results:statement.all(...args)}),run:async()=>({meta:{changes:Number(statement.run(...args).changes)}})};
 }}}};
 // Only the session service is stubbed. All track/account/profile SQL runs in SQLite.
 const actualPrepare=db.prepare;db.prepare=sql=>sql.startsWith('SELECT user_id, role')?{bind(){return {first:async()=>({user_id:'alice',role:'artist',verified:1,disabled:0,mfa_verified:0,expires_at:Date.now()+60000})}}}:actualPrepare(sql);
 const objects=new Map();const env={DB:db,ARTIST_AUTHENTICATED_UPLOADS_READY:'true',ARTIST_UPLOADS_ENABLED:'true',ARTIST_TRACK_MAX_BYTES:'1000000',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},TRACKS:{put:async(k,d)=>objects.set(k,d),get:async k=>objects.has(k)?{body:objects.get(k)}:null,delete:async k=>objects.delete(k)}};
 return {sqlite,env,objects};
}
function request(path,method='GET',body){return new Request(origin+path,{method,headers:{Origin:origin,Authorization:'Bearer '+'A'.repeat(43),'CF-Connecting-IP':'192.0.2.1',...(body?{'Content-Type':'audio/mpeg','Content-Length':String(body.length),'X-Music-Rights':'confirmed'}:{})},body});}
test('MP3 validation rejects ID3-only payloads and truncated frames, accepts actual Layer III frames with tags',()=>{
 const good=mp3();assert.equal(validArtistMp3(good),true);assert.equal(validArtistMp3(good.subarray(0,800)),false);
 assert.equal(validArtistMp3(new Uint8Array([73,68,51,4,0,0,0,0,0,0,1,2])),false);
 const tagged=new Uint8Array(good.length+10);tagged.set([73,68,51,4,0,0,0,0,0,0]);tagged.set(good,10);assert.equal(validArtistMp3(tagged),true);
 tagged[9]=127;assert.equal(validArtistMp3(tagged),false);
});
test('real reservation SQL enforces FREE, PRO, global bytes and simultaneous upload caps',async()=>{
 const {env,sqlite}=setup();const reserve=(id,limit=5,bytes=10,maxBytes=1000000)=>reserveArtistTrack(env.DB,{accountId:'alice',limit},{id,bytes,maxBytes});
 const concurrent=await Promise.all([reserve('a'),reserve('b'),reserve('c')]);assert.equal(concurrent.filter(Boolean).length,2);
 sqlite.exec("UPDATE artist_track_reservations SET state='stored'");
 for(let n=2;n<5;n++){assert.equal(await reserve('free'+n),true);sqlite.exec("UPDATE artist_track_reservations SET state='stored'");}
 assert.equal(await reserve('six'),false);assert.equal(await reserve('six-pro',49),true);sqlite.exec("UPDATE artist_track_reservations SET state='stored'");
 for(let n=6;n<49;n++){assert.equal(await reserve('pro'+n,49),true);sqlite.exec("UPDATE artist_track_reservations SET state='stored'");}
 assert.equal(await reserve('fifty',49),false);assert.equal(await reserve('downgraded',5),false);
 assert.equal(await reserveArtistTrack(env.DB,{accountId:'bob',limit:5},{id:'over-budget',bytes:100,maxBytes:500}),false);
});
test('upload, private playback, list and deletion run through real schema and release space after R2 deletion',async()=>{
 const {env,sqlite,objects}=setup();let r=await artistTrackUpload(request('/api/profiles/tracks/upload','POST',mp3()),env);assert.equal(r.status,201);const {id}=await r.json();
 r=await artistTracksApi(request('/api/profiles/tracks'),env);const listing=await r.json();assert.equal(listing.limit,5);assert.equal(listing.tracks.length,1);
 r=await artistTracksApi(request('/api/profiles/tracks/'+id),env);assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'audio/mpeg');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),mp3());
 r=await artistTracksApi(request('/api/profiles/tracks/'+id,'DELETE'),env);assert.equal(r.status,200);assert.equal(objects.size,0);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM artist_track_reservations').get().n,0);
});
test('cross-account read and delete cannot touch private R2 objects',async()=>{
 const {env,sqlite}=setup();sqlite.prepare("INSERT INTO artist_track_reservations VALUES(?,'bob',834,'stored',1)").run(id);
 env.TRACKS.get=env.TRACKS.delete=async()=>assert.fail('Accessed another account object');
 for(const method of ['GET','DELETE'])assert.equal((await artistTracksApi(request('/api/profiles/tracks/'+id,method),env)).status,404);
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM artist_track_reservations').get().n,1);
});
test('invalid bodies release only pre-storage reservations; uncertain puts retain reserved bytes',async()=>{
 const {env,sqlite}=setup();assert.equal((await artistTrackUpload(request('/api/profiles/tracks/upload','POST',new Uint8Array(834)),env)).status,400);
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM artist_track_reservations').get().n,0);
 env.TRACKS.put=async()=>{throw Error('uncertain write')};assert.equal((await artistTrackUpload(request('/api/profiles/tracks/upload','POST',mp3()),env)).status,503);
 assert.equal(sqlite.prepare('SELECT state FROM artist_track_reservations').get().state,'pending');
 const pending=sqlite.prepare('SELECT id FROM artist_track_reservations').get().id;
 assert.equal((await artistTracksApi(request('/api/profiles/tracks/'+pending,'DELETE'),env)).status,409);
});
test('failed deletes retain byte reservations and can retry safely',async()=>{
 const {env,sqlite,objects}=setup();sqlite.prepare("INSERT INTO artist_track_reservations VALUES(?,'alice',834,'stored',1)").run(id);objects.set('private/tracks/'+id,mp3());
 env.TRACKS.delete=async()=>{throw Error('uncertain delete')};assert.equal((await artistTracksApi(request('/api/profiles/tracks/'+id,'DELETE'),env)).status,503);
 assert.equal(sqlite.prepare('SELECT state FROM artist_track_reservations').get().state,'deleting');
 env.TRACKS.delete=async k=>objects.delete(k);assert.equal((await artistTracksApi(request('/api/profiles/tracks/'+id,'DELETE'),env)).status,200);
});
test('router preserves disabled, preview, rate-limit and foreign-origin protections',async()=>{
 const {env}=setup();for(const extra of [{ARTIST_UPLOADS_ENABLED:'false'},{PREVIEW_ISOLATED:'true'},{STOP_SERVICE:'true'}])assert.equal((await worker.fetch(request('/api/profiles/tracks'),{...env,...extra})).status,503);
 assert.equal((await worker.fetch(request('/api/profiles/tracks'),{...env,AUTH_RATE_LIMIT:{limit:async()=>({success:false})}})).status,429);
 const r=new Request(origin+'/api/profiles/tracks/'+id,{method:'DELETE',headers:{Origin:'https://evil.test'}});assert.equal((await worker.fetch(r,env)).status,403);
 assert.equal((await worker.fetch(new Request(origin+'/api/profiles/tracks'),env)).status,503);
});

test('changing the account role revokes access even with an unexpired artist session',async()=>{
 const {env,sqlite}=setup();sqlite.exec("UPDATE accounts SET role='visitor' WHERE id='alice'");
 env.TRACKS.put=env.TRACKS.get=env.TRACKS.delete=async()=>assert.fail('stale artist session accessed storage');
 assert.equal((await artistTrackUpload(request('/api/profiles/tracks/upload','POST',mp3()),env)).status,403);
 assert.equal((await artistTracksApi(request('/api/profiles/tracks'),env)).status,403);
});

test('daily global mutation cap counts failed attempts, blocks upload and deletion, and resets only on a new UTC day',async()=>{
 const {env,sqlite}=setup();const now=Date.now(),day=Math.floor(now/86400000);
 for(let n=0;n<100;n++)assert.equal(await reserveArtistTrackOperation(env.DB,now),true);
 assert.equal(await reserveArtistTrackOperation(env.DB,now),false);
 assert.equal((await artistTrackUpload(request('/api/profiles/tracks/upload','POST',mp3()),env)).status,429);
 sqlite.prepare("INSERT INTO artist_track_reservations VALUES(?,'alice',834,'stored',1)").run(id);
 env.TRACKS.delete=async()=>assert.fail('budget cap must stop R2 operations');
 assert.equal((await artistTracksApi(request('/api/profiles/tracks/'+id,'DELETE'),env)).status,429);
 assert.equal(sqlite.prepare('SELECT attempts FROM artist_track_operation_budget WHERE day=?').get(day).attempts,100);
 assert.equal(await reserveArtistTrackOperation(env.DB,(day+1)*86400000),true);
});
