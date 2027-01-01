import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {issueStudioSeal,sealInputValid} from '../cloudflare/studio-seal.mjs';
import worker from '../cloudflare/artists-api-entry.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';

const keys=generateKeyPairSync('ed25519');
const privateKey=keys.privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
const input={tool:'label',filename:'Banda 6 Latinos.wav',mediaType:'audio/wav',bytes:3,sha256:'a'.repeat(64)};
const token='A'.repeat(43);
function envFor(role='artist',paid=false){
 const DB={prepare(sql){return {bind(){return this},async first(){
  if(sql.includes('FROM sessions'))return {user_id:'user',role,verified:1,mfa_verified:1,disabled:0,expires_at:Date.now()+60000};
  if(sql.includes('JOIN owner_mfa'))return role==='owner'?{id:'user'}:null;
  if(sql.includes('studio_request'))return paid?{plan:'PRO_BUSINESS',paid_until:Date.now()+60000}:null;
  return null;
 }}}};
 return {DB,OWNER_ADMIN_ENABLED:'true',LABEL_RECORDING_ENABLED:'true',STEMS_ENABLED:'true',
  STEMS_MODE:'browser',STUDIO_MEDIA_ASSETS:{fetch:async()=>new Response('asset')},
  PAID_SUBSCRIPTIONS_VERIFIED:'true',AUTH_RATE_LIMIT:{limit:async()=>({success:true})},B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey};
}
function request({origin=ACCOUNT_ORIGIN,auth=true,body=input}={}){
 const headers={'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'};
 if(origin!==null)headers.Origin=origin;
 if(auth)headers.Cookie='__Host-b6l_session='+token;
 return new Request(ACCOUNT_ORIGIN+'/api/studio-seal/issue',{method:'POST',headers,body:JSON.stringify(body)});
}
test('signatures round-trip with DER and PEM keys; invalid filenames fail closed',async()=>{
 const receipt=await issueStudioSeal({B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey},input);
 assert.match(receipt.signature,/^[A-Za-z0-9_-]+$/);
 assert.equal(verify(null,Buffer.from(JSON.stringify(receipt.payload)),keys.publicKey,Buffer.from(receipt.signature,'base64url')),true);
 const pem=keys.privateKey.export({format:'pem',type:'pkcs8'});
 const pemReceipt=await issueStudioSeal({B6L_SEAL_PRIVATE_KEY_PKCS8:pem},input);
 assert.equal(verify(null,Buffer.from(JSON.stringify(pemReceipt.payload)),keys.publicKey,Buffer.from(pemReceipt.signature,'base64url')),true);
 for(const filename of ['../x.wav','a/b.wav','a\\b.wav','a\nb.wav','a\u0000b.wav',null])
  assert.equal(sealInputValid({...input,filename}),false,JSON.stringify(filename));
});
test('seal endpoint enforces session, entitlement, origin, stop and preview',async()=>{
 for(const [env,req,status] of [
  [envFor(),request({auth:false}),401],
  [envFor('visitor'),request(),403],
  [envFor('artist'),request(),403],
  [envFor('artist',true),request({origin:null}),403],
  [envFor('artist',true),request({origin:'https://evil.example'}),403],
  [{...envFor('artist',true),STOP_SERVICE:'true'},request(),503],
  [{...envFor('artist',true),PREVIEW_ISOLATED:'true'},request(),503],
  [envFor('artist',true),request({body:{...input,filename:'x'.repeat(5000)}}),413],
  [envFor('artist',true),request({body:{...input,sha256:'invalid'}}),400],
  [{...envFor('artist',true),AUTH_RATE_LIMIT:{limit:async()=>({success:false})}},request(),429],
  [envFor('artist',true),request(),201],
  [envFor('owner'),request(),201],
 ]){
  const res=await worker.fetch(req,env);assert.equal(res.status,status,await res.clone().text());
 }
});
test('local verification rejects altered bytes and signatures',async()=>{
 const file=new Blob(['abc'],{type:'audio/wav'});
 const digest=Buffer.from(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())).toString('hex');
 const receipt=await issueStudioSeal({B6L_SEAL_PRIVATE_KEY_PKCS8:privateKey},{...input,sha256:digest});
 const publicRaw=keys.publicKey.export({format:'jwk'}).x;
 const source=readFileSync(new URL('../cloudflare/studio-media/client/b6l-seal.mjs',import.meta.url),'utf8')
  .replace(/const PUBLIC_KEY_RAW='[^']*'/,"const PUBLIC_KEY_RAW='"+publicRaw+"'");
 const {verifyB6LSeal}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 assert.equal(await verifyB6LSeal(file,receipt),true);
 assert.equal(await verifyB6LSeal(new Blob(['abd'],{type:'audio/wav'}),receipt),false);
 assert.equal(await verifyB6LSeal(file,{...receipt,payload:{...receipt.payload,filename:'other.wav'}}),false);
});
