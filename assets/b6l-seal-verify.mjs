// Public verification and format-aware B6L seal embedding.
export const B6L_SEAL_PUBLIC_KEY='8KS7ucVl9Y1A7theqnaP3SmYe4QT-lR8cGlKIGMBTds';
const enc=new TextEncoder(),dec=new TextDecoder();
const MP4_UUID=Uint8Array.from([0xb6,0xb1,0xa7,0x09,0x4e,0x32,0x41,0x2f,0xa4,0xca,0x37,0x3a,0x04,0x01,0x13,0x05]);
const toBytes=value=>value instanceof Uint8Array?value:new Uint8Array(value);
const concat=(...parts)=>{const n=parts.reduce((s,p)=>s+p.length,0),out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const equal=(a,at,b)=>at>=0&&at+b.length<=a.length&&b.every((v,i)=>a[at+i]===v);
const txt=b=>dec.decode(b);
const json=b=>JSON.parse(txt(b));
export function decodeSealKey(value){const raw=atob(String(value).replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-String(value).length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
const b64url=b=>{let s='';for(const v of b)s+=String.fromCharCode(v);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
const ss=n=>Uint8Array.of((n>>21)&127,(n>>14)&127,(n>>7)&127,n&127);
const readSS=(b,p)=>((b[p]&127)<<21)|((b[p+1]&127)<<14)|((b[p+2]&127)<<7)|(b[p+3]&127);
const u32le=(b,p,n)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(p,n,true);
const r32le=(b,p)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p,true);
const u32be=(b,p,n)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(p,n,false);
const r32be=(b,p)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p,false);

export function inspectB6LMp3Source(bytes){
 const suspicious=/c2pa|urn:jumbf|content credentials|suno|generative|provenance/i;
 const asText=new TextDecoder('latin1').decode(bytes);
 if(suspicious.test(asText))return 'credential';
 let offset=0;
 if(bytes.length>=10&&String.fromCharCode(...bytes.slice(0,3))==='ID3'){
  const version=bytes[3],flags=bytes[5];
  if((version!==3&&version!==4)||flags!==0)return 'unverified';
  const size=bytes[6]*2097152+bytes[7]*16384+bytes[8]*128+bytes[9];
  if(bytes.slice(6,10).some(v=>v&128))return 'unverified';
  const end=10+size;if(end>bytes.length)return 'unverified';
  offset=10;
  while(offset+10<=end){
   if(bytes.slice(offset,offset+4).every(v=>v===0))break;
   const id=String.fromCharCode(...bytes.slice(offset,offset+4));
   if(!/^[A-Z0-9]{4}$/.test(id))return 'unverified';
   const n=version===4
    ?bytes[offset+4]*2097152+bytes[offset+5]*16384+bytes[offset+6]*128+bytes[offset+7]
    :(bytes[offset+4]*16777216)+(bytes[offset+5]*65536)+(bytes[offset+6]*256)+bytes[offset+7];
   if(bytes[offset+8]||bytes[offset+9]||offset+10+n>end)return 'unverified';
   if(!/^(?:TIT2|TPE1|TALB|TRCK|TCON|TDRC|TYER|TXXX|TCOM|TPE2|TPOS|COMM)$/.test(id))return 'unverified';
   offset+=10+n;
  }
  offset=end;
 }
 const audioEnd=bytes.length>=128&&String.fromCharCode(...bytes.slice(-128,-125))==='TAG'?bytes.length-128:bytes.length;
 if(offset+1>=audioEnd||bytes[offset]!==0xff||(bytes[offset+1]&0xe0)!==0xe0)return 'unverified';
 return 'no_credential_found';
}

function wavEmbed(b,receipt){
 if(!equal(b,0,enc.encode('RIFF'))||!equal(b,8,enc.encode('WAVE'))||b.length<12||r32le(b,4)+8!==b.length)throw Error('WAV container is not safe to seal.');
 const data=enc.encode(JSON.stringify(receipt)),chunk=new Uint8Array(8+data.length+(data.length&1));
 chunk.set(enc.encode('b6ls'));u32le(chunk,4,data.length);chunk.set(data,8);
 const out=concat(b,chunk);u32le(out,4,out.length-8);return out;
}
function wavExtract(b){
 if(!equal(b,0,enc.encode('RIFF'))||!equal(b,8,enc.encode('WAVE'))||b.length<12||r32le(b,4)+8!==b.length)return null;
 let p=12,start=-1,end=-1,receipt=null;
 while(p+8<=b.length){const id=txt(b.slice(p,p+4)),n=r32le(b,p+4),z=p+8+n+(n&1);if(z>b.length)throw Error('Invalid WAV chunk.');
  if(id==='b6ls'){if(receipt)throw Error('Duplicate seal chunks.');receipt=json(b.slice(p+8,p+8+n));start=p;end=z;}p=z;}
 if(!receipt)return null;const original=concat(b.slice(0,start),b.slice(end));u32le(original,4,original.length-8);return {receipt,original};
}
function mp3Embed(b,receipt){
 if(equal(b,0,enc.encode('ID3')))throw Error('MP3 already has an ID3 tag; this export needs a tag-preserving seal pass.');
 const payload=concat(enc.encode('org.studiosb6l.seal'),Uint8Array.of(0),enc.encode(JSON.stringify(receipt)));
 const frame=new Uint8Array(10+payload.length);frame.set(enc.encode('PRIV'));frame.set(ss(payload.length),4);frame.set(payload,10);
 const head=new Uint8Array(10);head.set(enc.encode('ID3'));head[3]=4;head.set(ss(frame.length),6);return concat(head,frame,b);
}
function mp3Extract(b){
 if(!equal(b,0,enc.encode('ID3'))||b.length<20||b[3]!==4||b[5]!==0)return null;
 const n=readSS(b,6),end=10+n;if(end>b.length||!equal(b,10,enc.encode('PRIV')))return null;
 const frameSize=readSS(b,14);if(20+frameSize!==end)return null;
 const payload=b.slice(20,end),zero=payload.indexOf(0);if(zero<0||txt(payload.slice(0,zero))!=='org.studiosb6l.seal')return null;
 return {receipt:json(payload.slice(zero+1)),original:b.slice(end)};
}
function mp4Embed(b,receipt){
 const data=enc.encode(JSON.stringify(receipt)),size=24+data.length;if(size>0xffffffff)throw Error('MP4 seal is too large.');
 const box=new Uint8Array(size);u32be(box,0,size);box.set(enc.encode('uuid'),4);box.set(MP4_UUID,8);box.set(data,24);return concat(b,box);
}
function mp4Extract(b){
 for(let p=Math.max(0,b.length-65536);p<=b.length-24;p++){
  if(!equal(b,p+4,enc.encode('uuid'))||!equal(b,p+8,MP4_UUID))continue;
  const n=r32be(b,p);if(n===b.length-p&&n>=24)return {receipt:json(b.slice(p+24)),original:b.slice(0,p)};
 }return null;
}
function vintRead(b,p){
 const first=b[p];if(first===undefined)throw Error('Invalid EBML size.');let mask=128,w=1;while(w<=8&&!(first&mask)){mask>>=1;w++;}
 if(w>8||p+w>b.length)throw Error('Invalid EBML size.');
 let value=BigInt(first&(mask-1));for(let i=1;i<w;i++)value=(value<<8n)|BigInt(b[p+i]);
 return {width:w,value:Number(value),unknown:value===(1n<<BigInt(7*w))-1n};
}
function vintWrite(value,width=0){
 const n=BigInt(value);if(!width){for(width=1;width<=8;width++)if(n<(1n<<BigInt(7*width))-1n)break;}
 if(width>8||n>=(1n<<BigInt(7*width))-1n)throw Error('EBML seal is too large.');
 const all=n|(1n<<BigInt(7*width)),out=new Uint8Array(width);for(let i=width-1;i>=0;i--)out[i]=Number((all>>BigInt(8*(width-1-i)))&255n);return out;
}
function webmSegment(b){
 const id=Uint8Array.of(0x18,0x53,0x80,0x67);let at=-1;
 for(let i=0;i<Math.min(1024,b.length-5);i++)if(equal(b,i,id)){at=i;break;}
 if(at<0)throw Error('WebM Segment not found.');
 const s=vintRead(b,at+4);return {at,width:s.width,start:at+4+s.width,size:s.value,unknown:s.unknown};
}
function webmEmbed(b,receipt){
 const seg=webmSegment(b),jsonText=enc.encode(JSON.stringify(receipt)),payload=concat(enc.encode('STUDIOSB6L-SEAL:'),jsonText),el=concat(Uint8Array.of(0xec),vintWrite(payload.length),payload);
 if(seg.unknown)return concat(b,el);
 if(seg.start+seg.size!==b.length)throw Error('WebM Segment has trailing elements.');
 return concat(b.slice(0,seg.at+4),vintWrite(seg.size+el.length,seg.width),b.slice(seg.start),el);
}
function webmExtract(b){
 const seg=webmSegment(b),id=Uint8Array.of(0xec);let at=-1,size=0,width=0;
 for(let p=Math.max(seg.start,b.length-65536);p<b.length-2;p++)if(equal(b,p,id)){
  try{const s=vintRead(b,p+1),end=p+1+s.width+s.value;if(end===b.length){at=p;size=s.value;width=s.width;}}catch{}
 }
 if(at<0)return null;const start=at+1+width,mark=enc.encode('STUDIOSB6L-SEAL:');
 if(!equal(b,start,mark))return null;const receipt=json(b.slice(start+mark.length));
 const block=1+width+size;
 if(seg.unknown)return {receipt,original:b.slice(0,at)};
 if(seg.start+seg.size!==b.length)return null;
 return {receipt,original:concat(b.slice(0,seg.at+4),vintWrite(seg.size-block,seg.width),b.slice(seg.start,at))};
}
function zipEnd(b){
 const sig=Uint8Array.of(80,75,5,6);for(let p=b.length-22;p>=Math.max(0,b.length-65557);p--)if(equal(b,p,sig))return p;return -1;
}
function zipEmbed(b,receipt){
 const p=zipEnd(b);if(p<0)throw Error('Invalid ZIP container.');
 const oldN=b[p+20]|b[p+21]<<8;if(p+22+oldN!==b.length)throw Error('ZIP trailing bytes are not supported.');
 const old=b.slice(p+22),mark=enc.encode('\nSTUDIOSB6L-SEAL:');
 const comment=concat(old,mark,enc.encode(JSON.stringify(receipt)));if(comment.length>65535)throw Error('ZIP seal comment is too large.');
 const head=b.slice(0,p+22);head[p+20]=comment.length&255;head[p+21]=(comment.length>>8)&255;return concat(head,comment);
}
function zipExtract(b){
 const p=zipEnd(b);if(p<0)return null;const n=b[p+20]|b[p+21]<<8;if(p+22+n!==b.length)return null;
 const comment=b.slice(p+22),mark=enc.encode('\nSTUDIOSB6L-SEAL:');let at=-1;
 for(let i=0;i<=comment.length-mark.length;i++)if(equal(comment,i,mark))at=i;
 if(at<0)return null;const receipt=json(comment.slice(at+mark.length)),old=comment.slice(0,at),head=b.slice(0,p+22);
 head[p+20]=old.length&255;head[p+21]=(old.length>>8)&255;return {receipt,original:concat(head,old)};
}
function textEmbed(b,receipt){return concat(b,enc.encode('\n\n[STUDIOSB6L-SEAL:'+b64url(enc.encode(JSON.stringify(receipt)))+']\n'));}
function textExtract(b){
 const mark=enc.encode('\n\n[STUDIOSB6L-SEAL:');let at=-1;
 for(let i=0;i<=b.length-mark.length;i++)if(equal(b,i,mark))at=i;
 if(at<0||b[b.length-2]!==93||b[b.length-1]!==10)return null;
 const receipt=json(decodeSealKey(txt(b.slice(at+mark.length,b.length-2))));
 return {receipt,original:b.slice(0,at)};
}
function mediaType(file){return (file.type||'').split(';')[0].toLowerCase();}
export async function embedB6LSeal(file,receipt){
 if(!(file instanceof Blob)||!receipt?.payload||typeof receipt.signature!=='string')throw Error('Invalid seal receipt.');
 const b=new Uint8Array(await file.arrayBuffer()),type=mediaType(file);
 let out;if(type==='audio/wav')out=wavEmbed(b,receipt);else if(type==='audio/mpeg')out=mp3Embed(b,receipt);else if(type==='video/mp4')out=mp4Embed(b,receipt);else if(type==='video/webm')out=webmEmbed(b,receipt);else if(type==='application/zip')out=zipEmbed(b,receipt);else if(type==='text/plain')out=textEmbed(b,receipt);else throw Error('Este formato não aceita o selo STUDIOS B6L.');
 return new Blob([out],{type:file.type});
}
function extract(b,type){
 if(type==='audio/wav')return wavExtract(b);if(type==='audio/mpeg')return mp3Extract(b);if(type==='video/mp4')return mp4Extract(b);if(type==='video/webm')return webmExtract(b);if(type==='application/zip')return zipExtract(b);if(type==='text/plain')return textExtract(b);return null;
}
export async function verifyB6LSeal(file,receipt=null,publicKey=B6L_SEAL_PUBLIC_KEY){
 if(!(file instanceof Blob))return false;
 let original=new Uint8Array(await file.arrayBuffer());
 if(!receipt){let embedded;try{embedded=extract(original,mediaType(file));}catch{return false;}if(!embedded)return false;receipt=embedded.receipt;original=embedded.original;}
 if(!receipt?.payload||typeof receipt.signature!=='string')return false;
 const p=receipt.payload;if(p.version!=='STUDIOSB6L-SEAL-1'||p.issuer!=='STUDIOS B6L'||p.bytes!==original.length)return false;
 const digest=await crypto.subtle.digest('SHA-256',original),hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(hash!==p.sha256)return false;
 const key=await crypto.subtle.importKey('raw',decodeSealKey(publicKey),{name:'Ed25519'},false,['verify']);
 return crypto.subtle.verify({name:'Ed25519'},key,decodeSealKey(receipt.signature),enc.encode(JSON.stringify(p)));
}
