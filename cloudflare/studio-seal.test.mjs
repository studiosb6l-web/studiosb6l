import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {issueStudioSeal,sealInputValid} from './studio-seal.mjs';

globalThis.crypto??=webcrypto;
const input={tool:'label',filename:'take.wav',mediaType:'audio/wav',bytes:4096,sha256:'a'.repeat(64)};
const decode=value=>Buffer.from(value.replace(/-/g,'+').replace(/_/g,'/'),'base64');

test('seal input accepts a bounded supported media receipt',()=>{
  assert.equal(sealInputValid(input),true);
  assert.equal(sealInputValid({...input,tool:'unknown'}),false);
  assert.equal(sealInputValid({...input,filename:'../take.wav'}),false);
  assert.equal(sealInputValid({...input,sha256:'not-a-hash'}),false);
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
