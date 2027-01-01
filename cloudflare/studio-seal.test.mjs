import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {issueStudioSeal,sealInputValid,sealKeyReady,sealPublicKey} from './studio-seal.mjs';

globalThis.crypto??=webcrypto;
const input={tool:'label',filename:'take.wav',mediaType:'audio/wav',bytes:4096,sha256:'a'.repeat(64)};
const decode=value=>Buffer.from(value.replace(/-/g,'+').replace(/_/g,'/'),'base64');

test('seal input accepts a bounded supported media receipt',()=>{
  assert.equal(sealInputValid(input),true);
  assert.equal(sealInputValid({...input,tool:'unknown'}),false);
  assert.equal(sealInputValid({...input,filename:'../take.wav'}),false);
  assert.equal(sealInputValid({...input,sha256:'not-a-hash'}),false);
});

test('seal filenames accept real exports and reject paths and control characters',()=>{
  const names=['studiosb6l-label.wav','studiosb6l-label.mp4','studiosb6l-label.webm','studiosb6l-creditos.txt','music.wav','Mesa – Canção.wav'];
  for(const tool of ['label','mesa']){
    for(const filename of names)assert.equal(sealInputValid({...input,tool,filename}),true,filename);
    for(const filename of ['', '../take.wav', 'folder/take.wav', 'folder'+String.fromCharCode(92)+'take.wav', 'a'.repeat(181)]){
      assert.equal(sealInputValid({...input,tool,filename}),false,JSON.stringify(filename));
    }
    for(const code of [...Array(32).keys(),127]){
      const filename='take'+String.fromCharCode(code)+'.wav';
      assert.equal(sealInputValid({...input,tool,filename}),false,'control '+code);
    }
    assert.equal(sealInputValid({...input,tool,filename:'a'.repeat(180)}),true);
  }
});

test('Ed25519 receipt verifies and rejects a changed payload',async()=>{
  const keys=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  const privateKey=Buffer.from(await webcrypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
  const result=await issueStudioSeal({B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey},input);
  const bytes=new TextEncoder().encode(JSON.stringify(result.payload));
  const signature=decode(result.signature);
  assert.equal(await webcrypto.subtle.verify({name:'Ed25519'},keys.publicKey,signature,bytes),true);
  const changed=new TextEncoder().encode(JSON.stringify({...result.payload,filename:'changed.wav'}));
  assert.equal(await webcrypto.subtle.verify({name:'Ed25519'},keys.publicKey,signature,changed),false);
});

import worker from './artists-api-entry.mjs';

const token='A'.repeat(43);
const origin='https://www.studiosb6l.com';
const accountOrigin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const sessionRow={user_id:'artist-1',role:'artist',verified:1,mfa_verified:0,disabled:0,expires_at:Date.now()+60_000};
function sealEnv({paid=null,preview=false}={}){
  return {
    PREVIEW_ISOLATED:preview?'true':'false',
    LABEL_RECORDING_ENABLED:'true',
    PAID_SUBSCRIPTIONS_VERIFIED:'true',
    B6L_SEAL_PRIVATE_KEY_PKCS8:'',
    AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
    STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response(null)},
    DB:{prepare(sql){return {bind(){return {first:async()=>{
      if(sql.includes('SELECT user_id, role'))return sessionRow;
      if(sql.includes('WITH studio_request'))return paid;
      return null;
    }}}}}},
  };
}
function sealRequest(){
  return new Request(accountOrigin+'/api/studio-seal/issue',{
    method:'POST',
    headers:{Origin:origin,Cookie:'__Host-b6l_session='+token,'CF-Connecting-IP':'192.0.2.10','Content-Type':'application/json'},
    body:JSON.stringify(input),
  });
}

test('preview isolation blocks seal issuance before session or signing-key checks',async()=>{
  const response=await worker.fetch(sealRequest(),sealEnv({preview:true}));
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/Preview operations are disabled/);
});

test('an unpaid non-owner cannot obtain a seal from the signing endpoint',async()=>{
  const keys=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  const env=sealEnv();
  env.B6L_SEAL_PRIVATE_KEY_PKCS8=Buffer.from(await webcrypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
  const response=await worker.fetch(sealRequest(),env);
  assert.equal(response.status,403);
});

test('a paid studio account can request a seal after server-side entitlement checks',async()=>{
  const keys=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  const env=sealEnv({paid:{plan:'PRO_BUSINESS',paid_until:Date.now()+60_000,studio_exception:0}});
  env.B6L_SEAL_PRIVATE_KEY_PKCS8=Buffer.from(await webcrypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
  const response=await worker.fetch(sealRequest(),env);
  assert.equal(response.status,201);
  const body=await response.json();
  const valid=await webcrypto.subtle.verify(
    {name:'Ed25519'},keys.publicKey,decode(body.receipt.signature),new TextEncoder().encode(JSON.stringify(body.receipt.payload))
  );
  assert.equal(valid,true);
});

test('readiness verifies the configured key pair without exposing secrets',async()=>{
 const keys=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const other=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const privateKey=Buffer.from(await webcrypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64');
 const raw=key=>Buffer.from(key).toString('base64url');
 const pub=raw(await webcrypto.subtle.exportKey('raw',keys.publicKey));
 const wrong=raw(await webcrypto.subtle.exportKey('raw',other.publicKey));
 assert.equal(await sealKeyReady({B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey},pub),true);
 assert.equal(await sealKeyReady({B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey},wrong),false);
 assert.equal(await sealKeyReady({},pub),false);
});
test('public verifier and studio client use the same public key',async()=>{
 const {B6L_SEAL_PUBLIC_KEY}=await import('../assets/b6l-seal-verify.mjs');
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('./studio-media/client/b6l-seal.mjs',import.meta.url),'utf8');
 assert.ok(source.includes("const PUBLIC_KEY_RAW='"+B6L_SEAL_PUBLIC_KEY+"'"));
});
test('seal endpoint limits bodies even without a content length',async()=>{
 const req=new Request(accountOrigin+'/api/studio-seal/issue',{method:'POST',
  headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.10'},body:'x'.repeat(4097)});
 assert.equal((await worker.fetch(req,sealEnv())).status,413);
});

test('readiness exposes only the public verification component',async()=>{
 const keys=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const env={B6L_SEAL_PRIVATE_KEY_PKCS8:Buffer.from(await webcrypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64')};
 const expected=Buffer.from(await webcrypto.subtle.exportKey('raw',keys.publicKey)).toString('base64url');
 assert.equal(await sealPublicKey(env),expected);
 assert.equal(await sealPublicKey({}),null);
 const response=await worker.fetch(new Request(accountOrigin+'/api/studio-seal/status',{headers:{'CF-Connecting-IP':'192.0.2.10'}}),sealEnv());
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{ok:false,ready:false});
});

test('source inspection blocks unknown or credential-bearing containers',async()=>{
 const {inspectSealSource,createB6LSeal}=await import('./studio-media/client/b6l-seal.mjs');
 const chunk=(tag,body)=>{const h=Buffer.alloc(8);h.write(tag);h.writeUInt32LE(body.length,4);return Buffer.concat([h,body,Buffer.alloc(body.length%2)]);};
 const wav=chunks=>{const body=Buffer.concat([Buffer.from('WAVE'),...chunks]),h=Buffer.alloc(8);h.write('RIFF');h.writeUInt32LE(body.length,4);return new Blob([h,body],{type:'audio/wav'});};
 const fmt=chunk('fmt ',Buffer.alloc(16)),data=chunk('data',Buffer.from([1,2]));
 assert.equal(await inspectSealSource(wav([fmt,data])),'no_credential_found');
 assert.equal(await inspectSealSource(wav([fmt,chunk('c2pa',Buffer.from('x')),data])),'credential');
 assert.equal(await inspectSealSource(wav([fmt,chunk('bext',Buffer.from('x')),data])),'unverified');
 assert.equal(await inspectSealSource(new Blob(['not wav'])),'unverified');
 await assert.rejects(createB6LSeal(wav([fmt,data]),'take.wav','mesa','unverified'),/proveniência/);
});

test('the private Mesa package includes the same seal module served to LABEL',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 assert.match(read('./stems/build-browser-package.py'),/copyfile\(tool\.parent\/'studio-media'\/'client'\/'b6l-seal\.mjs',staged\/'b6l-seal\.mjs'\)/);
 assert.match(read('./stems/routes.mjs'),/'b6l-seal\.mjs'/);
 assert.match(read('./studio-media/routes.mjs'),/'b6l-seal\.mjs'/);
});
