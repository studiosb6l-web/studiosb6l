import {embedB6LSeal,inspectB6LMp3Source} from '/assets/b6l-seal-verify.mjs';
// STUDIOS B6L Seal: signs the SHA-256 digest of the final exported bytes.
const PUBLIC_KEY_RAW='8KS7ucVl9Y1A7theqnaP3SmYe4QT-lR8cGlKIGMBTds';
const encoder=new TextEncoder();
const toBase64Url=bytes=>{
 let raw='';for(const byte of new Uint8Array(bytes))raw+=String.fromCharCode(byte);
 return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
};
const fromBase64Url=value=>{
 const raw=atob(String(value).replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-String(value).length%4)%4));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
};
// Conservative eligibility check, not a C2PA validator. Unknown metadata stays unsealed.
export async function inspectSealSource(blob){
 if(!(blob instanceof Blob)||blob.size<12||blob.size>250*1024*1024)return 'unverified';
 if(blob.type.split(';')[0]==='audio/mpeg')return inspectB6LMp3Source(new Uint8Array(await blob.arrayBuffer()));
 const read=(p,n)=>blob.slice(p,p+n).arrayBuffer(),tag=(v,p)=>String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));
 const header=new DataView(await read(0,12));
 if(tag(header,0)!=='RIFF'||tag(header,8)!=='WAVE'||header.getUint32(4,true)!==blob.size-8)return 'unverified';
 let offset=12,count=0,fmt=false,data=false,unknown=false;
 while(offset+8<=blob.size&&count++<256){
  const h=new DataView(await read(offset,8)),kind=tag(h,0).toLowerCase(),n=h.getUint32(4,true),end=offset+8+n+(n%2);
  if(end>blob.size)return 'unverified';
  if(['c2pa','jumb'].includes(kind))return 'credential';
  if(kind==='fmt ')fmt=n>=16;
  else if(kind==='data')data=n>0;
  else if(kind==='list'&&n>=4){
   const b=new DataView(await read(offset+8,4));
   if(tag(b,0)!=='INFO'||n>262144)unknown=true;
   else {
    const s=new TextDecoder().decode(await read(offset+8,n));
    if(/c2pa|urn:jumbf|content credentials|suno|generative|provenance/i.test(s))return 'credential';
   }
  }else if(!['fact','junk','pad '].includes(kind))unknown=true;
  offset=end;
 }
 return fmt&&data&&!unknown&&offset===blob.size?'no_credential_found':'unverified';
}

export async function createB6LSeal(blob,filename,tool,sourceStatus){
 if(sourceStatus!=='no_credential_found'&&!(sourceStatus==='new_metadata'&&tool==='label'&&blob?.type?.split(';')[0]==='text/plain'))
  throw new Error('Selo não emitido: não foi possível confirmar a preservação da proveniência da fonte.');

 if(!(blob instanceof Blob)||!blob.size||blob.size>250*1024*1024)throw new Error('Não é possível selar um ficheiro vazio.');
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
 return embedB6LSeal(blob,data.receipt);
}
export function downloadB6LSeal(blob,filename){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename+'.b6l-seal.json';link.hidden=true;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000);
}
export async function verifyB6LSeal(file,receipt){
 if(!(file instanceof Blob)||!receipt?.payload||typeof receipt.signature!=='string')return false;
 const p=receipt.payload;
 if(p.version!=='STUDIOSB6L-SEAL-1'||p.issuer!=='STUDIOS B6L'||p.bytes!==file.size)return false;
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 const sha256=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(sha256!==p.sha256)return false;
 if(PUBLIC_KEY_RAW.startsWith('__'))throw new Error('Chave pública do selo ainda não configurada.');
 const key=await crypto.subtle.importKey('raw',fromBase64Url(PUBLIC_KEY_RAW),{name:'Ed25519'},false,['verify']);
 return crypto.subtle.verify({name:'Ed25519'},key,fromBase64Url(receipt.signature),encoder.encode(JSON.stringify(p)));
}
