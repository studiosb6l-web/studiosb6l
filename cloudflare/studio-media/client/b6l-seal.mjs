// STUDIOS B6L Seal: signs the SHA-256 digest of the final exported bytes.
const PUBLIC_KEY_RAW='__PUBLIC_KEY_RAW_BASE64URL__';
const encoder=new TextEncoder();
const toBase64Url=bytes=>{
 let raw='';for(const byte of new Uint8Array(bytes))raw+=String.fromCharCode(byte);
 return btoa(raw).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
};
const fromBase64Url=value=>{
 const raw=atob(String(value).replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-String(value).length%4)%4));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
};
export async function createB6LSeal(blob,filename,tool){
 if(!(blob instanceof Blob)||!blob.size)throw new Error('Não é possível selar um ficheiro vazio.');
 if(!['label','mesa'].includes(tool))throw new Error('Origem do selo inválida.');
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 const sha256=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
 const response=await fetch('/api/studio-seal/issue',{
  method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({tool,filename:String(filename),mediaType:(blob.type||'application/octet-stream').split(';')[0],bytes:blob.size,sha256}),
 });
 let data;try{data=await response.json();}catch{data={};}
 if(!response.ok||data.ok!==true||!data.receipt)throw new Error(data.error||'Não foi possível gerar o selo criptográfico. O ficheiro não foi descarregado.');
 return new Blob([JSON.stringify(data.receipt,null,2)+'\\n'],{type:'application/vnd.studiosb6l.seal+json'});
}
export function downloadB6LSeal(blob,filename){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename+'.b6l-seal.json';link.hidden=true;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000);
}
export async function verifyB6LSeal(file,receipt){
 if(!(file instanceof Blob)||!receipt?.payload||typeof receipt.signature!=='string')return false;
 const p=receipt.payload;
 if(p.version!=='STUDIOSB6L-SEAL-1'||p.issuer!=='STUDIOS B6L'||p.bytes!==file.size||p.mediaType!==(file.type||'application/octet-stream').split(';')[0])return false;
 if(file.name&&p.filename!==file.name)return false;
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 const sha256=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(sha256!==p.sha256)return false;
 if(PUBLIC_KEY_RAW.startsWith('__'))throw new Error('Chave pública do selo ainda não configurada.');
 const key=await crypto.subtle.importKey('raw',fromBase64Url(PUBLIC_KEY_RAW),{name:'Ed25519'},false,['verify']);
 return crypto.subtle.verify({name:'Ed25519'},key,fromBase64Url(receipt.signature),encoder.encode(JSON.stringify(p)));
}
