import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {embedB6LSeal,verifyB6LSeal,inspectB6LMp3Source} from '../assets/b6l-seal-verify.mjs';

const enc=new TextEncoder(),b64url=bytes=>Buffer.from(bytes).toString('base64url');
async function receiptFor(bytes,privateKey){
 const payload={version:'STUDIOSB6L-SEAL-1',issuer:'STUDIOS B6L',bytes:bytes.length,sha256:Buffer.from(await webcrypto.subtle.digest('SHA-256',bytes)).toString('hex')};
 const signature=await webcrypto.subtle.sign({name:'Ed25519'},privateKey,enc.encode(JSON.stringify(payload)));
 return {payload,signature:b64url(signature)};
}
function wav(){
 const b=new Uint8Array(48),v=new DataView(b.buffer),put=(p,s)=>b.set(enc.encode(s),p);
 put(0,'RIFF');v.setUint32(4,40,true);put(8,'WAVE');put(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,48000,true);v.setUint32(28,96000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,4,true);b.set([1,2,3,4],44);return b;
}
function box(type,data){const b=new Uint8Array(8+data.length);new DataView(b.buffer).setUint32(0,b.length);b.set(enc.encode(type),4);b.set(data,8);return b;}
function zip(){return Uint8Array.of(80,75,5,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);}
const formats=[
 ['audio/wav',()=>wav()],
 ['audio/mpeg',()=>Uint8Array.of(0xff,0xfb,0x90,0x64,1,2,3)],
 ['video/mp4',()=>box('ftyp',enc.encode('isom\0\0\0\0'))],
 ['video/webm',()=>Uint8Array.of(0x18,0x53,0x80,0x67,0xff,0x42,0x86,0x81,0x01)],
 ['application/zip',()=>zip()],
 ['text/plain',()=>enc.encode('STUDIOS B6L\nCréditos de gravação.')],
];
test('embedded seals verify for WAV, MP3, MP4, WebM, ZIP and text; edits fail verification',async()=>{
 const pair=await webcrypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const publicKey=b64url(await webcrypto.subtle.exportKey('raw',pair.publicKey));
 for(const [type,make] of formats){
  const original=make(),receipt=await receiptFor(original,pair.privateKey);
  const sealed=await embedB6LSeal(new Blob([original],{type}),receipt);
  assert.equal(await verifyB6LSeal(sealed,null,publicKey),true,type+' valid');
  const changed=new Uint8Array(await sealed.arrayBuffer());changed[0]^=1;
  assert.equal(await verifyB6LSeal(new Blob([changed],{type}),null,publicKey),false,type+' tamper');
 }
});
test('Mesa accepts MP3 without credentials and blocks credential or unknown ID3 metadata',()=>{
 const raw=new Uint8Array([0xff,0xfb,0x90,0x64,1,2,3]);
 assert.equal(inspectB6LMp3Source(raw),'no_credential_found');
 const frames=new Uint8Array(15);frames.set(enc.encode('TIT2'));frames[7]=5;frames.set([0,84,101,115,116],10);
 const tagged=new Uint8Array(10+frames.length+raw.length);tagged.set(enc.encode('ID3'),0);tagged[3]=3;tagged[9]=frames.length;tagged.set(frames,10);tagged.set(raw,10+frames.length);
 assert.equal(inspectB6LMp3Source(tagged),'no_credential_found');
 const credential=tagged.slice();credential.set(enc.encode('C2PA'),24);
 assert.equal(inspectB6LMp3Source(credential),'credential');
 const unknown=tagged.slice();unknown.set(enc.encode('APIC'),10);
 assert.equal(inspectB6LMp3Source(unknown),'unverified');
});
