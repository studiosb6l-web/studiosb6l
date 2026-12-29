import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash,webcrypto} from 'node:crypto';
const require=createRequire(import.meta.url);
const {Miniflare}=require(process.env.MINIFLARE_MODULE||'miniflare');
const code=await readFile(new URL('../cloudflare/provenance/routes.mjs',import.meta.url),'utf8');
const schema=await readFile(new URL('../cloudflare/provenance/schema.sql',import.meta.url),'utf8');
const keypair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const priv={...await crypto.subtle.exportKey('jwk',keypair.privateKey),kid:'local-test-key'};
const pub={...await crypto.subtle.exportKey('jwk',keypair.publicKey),kid:priv.kid};
const url='http://localhost:8787';
const wasmFixture=Buffer.alloc(64);
wasmFixture.write('RIFF',0);wasmFixture.writeUInt32LE(56,4);wasmFixture.write('WAVEfmt ',8);
wasmFixture.writeUInt32LE(16,16);wasmFixture.writeUInt16LE(1,20);wasmFixture.writeUInt16LE(2,22);
wasmFixture.writeUInt32LE(48000,24);wasmFixture.writeUInt32LE(288000,28);wasmFixture.writeUInt16LE(6,32);
wasmFixture.writeUInt16LE(24,34);wasmFixture.write('data',36);wasmFixture.writeUInt32LE(20,40);
const hash=createHash('sha256').update(wasmFixture).digest('hex');
const altered=createHash('sha256').update(Buffer.concat([wasmFixture,Buffer.from([1])])).digest('hex');
const data={hash_sha256:hash,title:'<Ensaio> de integridade',isrc:'QT9BX0000000'};
test('Isolated Worker + D1: rejects unauthorized requests, persists exact manifest, verifies signature, fails closed',async()=>{
 const mf=new Miniflare({modules:true,script:code+`\nexport default {fetch(request,env){return provenanceRoute(request,env,{owner:async req=>req.headers.get('X-Local-Test-Owner')==='fixture-only'})}};`,compatibilityDate:'2025-06-01',d1Databases:['PROVENANCE_DB'],bindings:{
 PREVIEW_ISOLATED:'true',PROVENANCE_TEST_ENABLED:'true',PROVENANCE_SIGNING_KEY_JWK:JSON.stringify(priv),PROVENANCE_PUBLIC_KEYS_JSON:JSON.stringify([pub])}});
 try{
 const db=await mf.getD1Database('PROVENANCE_DB');
 for(const stmt of schema.replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
 const call=(path,init)=>mf.dispatchFetch(url+path,init);
 const post=(path,b,headers={})=>call(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(b)});
 const owner={Origin:url,'X-Local-Test-Owner':'fixture-only'};
 assert.equal((await post('/api/provenance/seals',data,{Origin:url})).status,403);
 assert.equal((await post('/api/provenance/seals',data,{...owner,Origin:'https://other.invalid'})).status,403);
 assert.equal((await post('/api/provenance/seals',{...data,audio:'fake'},owner)).status,400);
 assert.equal((await post('/api/provenance/seals',{...data,title:'x'.repeat(2200)},owner)).status,400);
 const saved=await post('/api/provenance/seals',data,owner);assert.equal(saved.status,201);
 const record=await saved.json(), m=JSON.parse(record.manifest_json);
 assert.equal(m.hash_sha256,hash);assert.equal(m.isni,'TESTE-NAO-ATRIBUIDO');assert.equal(m.timestamp_status,'not_attested');
 assert.equal(m.test_only,true);assert.ok(!('address' in m));
 const keys=await (await call('/.well-known/studiosb6l-pubkey.json')).json();assert.ok(!('d' in keys.keys[0]));
 const verifyKey=await webcrypto.subtle.importKey('jwk',keys.keys[0],{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 assert.equal(await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},verifyKey,Buffer.from(record.signature,'base64url'),Buffer.from(record.manifest_json)),true);
 assert.equal((await post('/api/provenance/seals',data,owner)).status,200);
 assert.equal((await post('/api/provenance/seals',{...data,title:'Diferente'},owner)).status,409);
 assert.equal((await post('/api/provenance/lookup',{hash_sha256:altered})).status,404);
 const byHash=await post('/api/provenance/lookup',{hash_sha256:hash},{Origin:'https://www.studiosb6l.com'});
 assert.equal(byHash.headers.get('access-control-allow-origin'),'https://www.studiosb6l.com');assert.deepEqual(await byHash.json(),record);
 const page=await call('/verify/'+record.id);assert.equal(page.status,200);assert.match(await page.text(),/&lt;Ensaio&gt; de integridade/);
 const stored=await db.prepare('SELECT timestamp_receipt FROM provenance_seals WHERE id=?').bind(record.id).first();assert.equal(stored.timestamp_receipt,null);
 await db.prepare('UPDATE provenance_seals SET manifest_json=? WHERE id=?').bind(record.manifest_json.replace('file_integrity_only','tampered'),record.id).run();
 assert.equal((await post('/api/provenance/lookup',{hash_sha256:hash})).status,503);
 assert.equal((await call('/verify/'+record.id)).status,503);
 }finally{await mf.dispose();}
});
test('provenance routes remain disabled outside isolated preview',async()=>{
 const {provenanceRoute}=await import('../cloudflare/provenance/routes.mjs');
 for(const env of [{},{PREVIEW_ISOLATED:'false',PROVENANCE_TEST_ENABLED:'true',PROVENANCE_DB:{}},{PREVIEW_ISOLATED:'true',PROVENANCE_TEST_ENABLED:'true',STOP_SERVICE:'true',PROVENANCE_DB:{}}]){
  assert.equal((await provenanceRoute(new Request(url+'/.well-known/studiosb6l-pubkey.json'),env)).status,404);
 }
});
