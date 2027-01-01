// Public verification key only. The matching private key stays in the Worker secret.
export const B6L_SEAL_PUBLIC_KEY='8KS7ucVl9Y1A7theqnaP3SmYe4QT-lR8cGlKIGMBTds';
export function decodeSealKey(value){
 const raw=atob(String(value).replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-String(value).length%4)%4));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
export async function verifyB6LSeal(file,receipt){
 if(!(file instanceof Blob)||!receipt?.payload||typeof receipt.signature!=='string')return false;
 const p=receipt.payload;
 if(p.version!=='STUDIOSB6L-SEAL-1'||p.issuer!=='STUDIOS B6L'||p.bytes!==file.size)return false;
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 const sha256=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(sha256!==p.sha256)return false;
 const key=await crypto.subtle.importKey('raw',decodeSealKey(B6L_SEAL_PUBLIC_KEY),{name:'Ed25519'},false,['verify']);
 return crypto.subtle.verify({name:'Ed25519'},key,decodeSealKey(receipt.signature),new TextEncoder().encode(JSON.stringify(p)));
}
