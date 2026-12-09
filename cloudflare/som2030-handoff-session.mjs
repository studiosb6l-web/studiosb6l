import {requestSessionToken} from './session-tokens.mjs';

const context=new TextEncoder().encode('STUDIOSB6L:SOM2030:LOCAL-HANDOFF:V1');

// Called only after the actual route session and entitlement have been
// verified. This context-specific tag is not accepted for authentication.
export async function som2030HandoffSession(request){
 const token=requestSessionToken(request);
 if(!token)return null;
 const secret=await crypto.subtle.importKey('raw',new TextEncoder().encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const tag=await crypto.subtle.sign('HMAC',secret,context);
 return Array.from(new Uint8Array(tag),v=>v.toString(16).padStart(2,'0')).join('');
}
