import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/artists-api-entry.mjs';
import legacy from '../artist-backend/src/index.js';
test('storage suspension rejects methods before any binding use, irrespective of old flags',async()=>{
 let calls=0;
 const trap=new Proxy({}, {get(){calls++;throw Error('Storage touched');}});
 const env={TRACKS:trap,DB:trap,ARTIST_UPLOADS_ENABLED:'true',ARTIST_AUTHENTICATED_UPLOADS_READY:'true'};
 for(const path of ['/api/storage/multipart','/api/uploads/sign','/api/files/a','/api/downloads/a','/api/tracks/a','/api/artist/apply','/api/profiles/media'])
  for(const method of ['GET','POST','PUT','DELETE','HEAD','OPTIONS']){
   const r=await worker.fetch(new Request('https://www.studiosb6l.com'+path,{method}),env);
   assert.equal(r.status,503);assert.equal((await r.json()).code,'R2_SUSPENDED');
  }
 assert.equal(calls,0);
 const r=await legacy.fetch(new Request('https://www.studiosb6l.com/api/artist/apply',{method:'POST'}),env);
 assert.equal(r.status,503);assert.equal(calls,0);
});
test('public status records suspension without touching storage',async()=>{
 const r=await worker.fetch(new Request('https://www.studiosb6l.com/api/storage-status'));
 assert.equal(r.status,200);assert.equal((await r.json()).r2Enabled,false);
});
