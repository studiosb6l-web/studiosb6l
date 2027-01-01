import {B6L_SEAL_PUBLIC_KEY,decodeSealKey} from '../assets/b6l-seal-verify.mjs';
const TYPES=new Set(['audio/wav','audio/mpeg','video/mp4','video/webm','application/zip','text/plain']);
const TOOLS=new Set(['label','mesa']);
const KEY_NAME='B6L_SEAL_PRIVATE_KEY_PKCS8';

function fromBase64(value){
  const clean=String(value||'').replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----/g,'').replace(/[ \t\r\n]/g,'');
  if(!clean||!/^[A-Za-z0-9+/]+={0,2}$/.test(clean))throw new Error('Seal key is not configured.');
  const raw=atob(clean),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
function toBase64Url(bytes){
  let raw='';for(const byte of new Uint8Array(bytes))raw+=String.fromCharCode(byte);
  return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function validInput(input){
  if(!input||typeof input!=='object'||!TOOLS.has(input.tool))return false;
  if(!/^[a-f0-9]{64}$/.test(String(input.sha256||'')))return false;
  if(!TYPES.has(String(input.mediaType||'')))return false;
  if(!Number.isSafeInteger(input.bytes)||input.bytes<1||input.bytes>250*1024*1024)return false;
  const filename=String(input.filename||'');
  return filename.length>0&&filename.length<=180&&
    !filename.includes('/')&&!filename.includes(String.fromCharCode(92))&&
    !Array.from(filename).some(char=>{const code=char.charCodeAt(0);return code<32||code===127;});
}
export function sealInputValid(input){return validInput(input);}
export async function issueStudioSeal(env,input){
  if(!validInput(input))throw new TypeError('Invalid seal request.');
  const encoded=env?.[KEY_NAME];
  if(typeof encoded!=='string'||!encoded)throw new Error('Seal signing key is not configured.');
  const key=await crypto.subtle.importKey('pkcs8',fromBase64(encoded),{name:'Ed25519'},false,['sign']);
  const payload={
    version:'STUDIOSB6L-SEAL-1',
    issuer:'STUDIOS B6L',
    verificationUrl:'https://www.studiosb6l.com/verificar-selo.html',
    tool:input.tool,
    filename:String(input.filename),
    mediaType:String(input.mediaType),
    bytes:input.bytes,
    sha256:String(input.sha256),
    issuedAt:new Date().toISOString(),
    id:crypto.randomUUID(),
  };
  const message=new TextEncoder().encode(JSON.stringify(payload));
  const signature=await crypto.subtle.sign({name:'Ed25519'},key,message);
  return {payload,signature:toBase64Url(signature)};
}

// Check the key pair without exposing the private key or issuing a receipt.
export async function sealKeyReady(env,publicKey=B6L_SEAL_PUBLIC_KEY){
 try{
  if(typeof env?.[KEY_NAME]!=='string'||!env[KEY_NAME])return false;
  const privateKey=await crypto.subtle.importKey('pkcs8',fromBase64(env[KEY_NAME]),{name:'Ed25519'},false,['sign']);
  const verifyKey=await crypto.subtle.importKey('raw',decodeSealKey(publicKey),{name:'Ed25519'},false,['verify']);
  const challenge=new TextEncoder().encode('STUDIOSB6L-SEAL-KEY-READINESS-1');
  const signature=await crypto.subtle.sign({name:'Ed25519'},privateKey,challenge);
  return await crypto.subtle.verify({name:'Ed25519'},verifyKey,signature,challenge);
 }catch{return false;}
}

// Return only the public verification component, never the private JWK fields.
export async function sealPublicKey(env){
 try{
  if(typeof env?.[KEY_NAME]!=='string'||!env[KEY_NAME])return null;
  const key=await crypto.subtle.importKey('pkcs8',fromBase64(env[KEY_NAME]),{name:'Ed25519'},true,['sign']);
  const jwk=await crypto.subtle.exportKey('jwk',key);
  return jwk.kty==='OKP'&&jwk.crv==='Ed25519'&&/^[A-Za-z0-9_-]{43}$/.test(jwk.x||'')?jwk.x:null;
 }catch{return null;}
}
