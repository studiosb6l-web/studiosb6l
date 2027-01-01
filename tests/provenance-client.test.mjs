import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fingerprint, verifyEnvelope} from '../cloudflare/studio-media/client/provenance-client.mjs';

const key=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const publicKey={...await crypto.subtle.exportKey('jwk',key.publicKey),kid:'local-test-key'};
const bytes=new Blob(['abc']);
const hash=await fingerprint(bytes);
const data={schema:'studiosb6l.integrity.v1',test_only:true,scope:'file_integrity_only',issuer:'STUDIOSB6L',hash_sha256:hash,kid:publicKey.kid,timestamp_status:'not_attested',timestamp_utc:'2026-12-29T00:00:00.000Z',id:'local-test-id',title:'Test'};
const enc=new TextEncoder();
async function envelope(attrs={}){
 const manifest_json=JSON.stringify({...data,...attrs});
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key.privateKey,enc.encode(manifest_json));
 return {id:data.id,manifest_json,signature:Buffer.from(sig).toString('base64url')};
}
test('hash is SHA-256 over exact bytes and rejects empty inputs',async()=>{
 assert.equal(hash,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
 await assert.rejects(fingerprint(new Blob([])));
});
test('serves the same verifier for public and authenticated tools',async()=>{
 const source=await readFile(new URL('../cloudflare/studio-media/client/provenance-client.mjs',import.meta.url));
 const mirror=await readFile(new URL('../assets/provenance-client.mjs',import.meta.url));
 assert.deepEqual(source,mirror);
});
test('verifies fingerprint and signed manifest using only the public key',async()=>{
 assert.deepEqual(await verifyEnvelope(await envelope(),{keys:[publicKey]},hash),{id:data.id,manifest:data});
});
test('byte changes and metadata tampering do not validate',async()=>{
 const r=await envelope(),mutated=await fingerprint(new Blob(['abd']));
 await assert.rejects(verifyEnvelope(r,{keys:[publicKey]},mutated));
 await assert.rejects(verifyEnvelope({...r,manifest_json:r.manifest_json.replace('Test','Other')},{keys:[publicKey]},hash));
 await assert.rejects(verifyEnvelope({...r,id:'another-id'},{keys:[publicKey]},hash));
});
test('refuses unverifiable keys and mislabelled independent time attestations',async()=>{
 const r=await envelope();
 await assert.rejects(verifyEnvelope(r,{keys:[{...publicKey,kid:'unknown'}]},hash));
 await assert.rejects(verifyEnvelope(r,{keys:[publicKey,publicKey]},hash));
 await assert.rejects(verifyEnvelope(r,{keys:[{...publicKey,d:'secret'}]},hash));
 await assert.rejects(verifyEnvelope(await envelope({timestamp_status:'attested'}),{keys:[publicKey]},hash));
});

test('source check detects embedded credentials and refuses unknown containers without modifying bytes',async()=>{
 const {inspectSealSource}=await import('../assets/provenance-client.mjs');
 const make=(chunks)=>{
  const body=Buffer.concat(chunks.map(([name,bytes])=>{const h=Buffer.alloc(8);h.write(name);h.writeUInt32LE(bytes.length,4);return Buffer.concat([h,bytes,Buffer.alloc(bytes.length%2)]);}));
  const h=Buffer.from('RIFF0000WAVE');h.writeUInt32LE(body.length+4,4);return new Blob([h,body],{type:'audio/wav'});
 };
 const pcm=[['fmt ',Buffer.alloc(16)],['data',Buffer.alloc(6)]];
 assert.equal(await inspectSealSource(make(pcm)),'no_credential_found');
 assert.equal(await inspectSealSource(make([...pcm,['C2PA',Buffer.from([1])]])),'credential');
 assert.equal(await inspectSealSource(make([...pcm,['LIST',Buffer.from('INFO created using Suno')]])),'credential');
 assert.equal(await inspectSealSource(make([...pcm,['axml',Buffer.from('unknown XML')]])),'unverified');
 assert.equal(await inspectSealSource(new Blob(['ID3 unknown'])), 'unverified');
});
