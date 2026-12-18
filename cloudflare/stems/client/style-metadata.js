/* Suggest only an explicitly tagged genre; do not infer a genre from BPM/title. */
(() => {
 'use strict';
 const map={rock:'rock','indie':'indie','alternativo':'indie','alternative':'indie','alternative rock':'indie','heavy metal':'metal',metal:'metal',blues:'blues',bachata:'bachata',salsa:'salsa',merengue:'merengue',samba:'samba','bossa nova':'samba',afrobeat:'afro',afrobeats:'afro','musica africana':'afro','african':'afro','african music':'afro',reggae:'reggae',dub:'reggae',pop:'pop',soul:'soul','r&b':'soul','rhythm and blues':'soul','hip-hop':'hiphop','hip hop':'hiphop',rap:'hiphop',eletronica:'electronic',electronic:'electronic',dance:'electronic',jazz:'jazz',acoustica:'acoustic',acoustic:'acoustic',folk:'acoustic',fado:'fado',country:'country',classical:'classical',classica:'classical',orchestral:'classical',orquestral:'classical',cinema:'cinema',soundtrack:'cinema','banda sonora':'cinema',opera:'opera',choral:'choral',coral:'choral',sacra:'choral',sacred:'choral',ambient:'ambient',ambiente:'ambient',experimental:'ambient'};
 // Common ID3v1 numeric genres when represented in TCON.
 const numbers={0:'blues',1:'classic rock',2:'country',3:'dance',6:'grunge',7:'hip-hop',8:'jazz',9:'metal',10:'new age',13:'pop',14:'r&b',15:'rap',16:'reggae',17:'rock',19:'industrial',24:'soundtrack',26:'ambient',32:'classical',40:'alternative rock',48:'ethnic',50:'darkwave',52:'electronic',78:'rock & roll',80:'folk',92:'progressive rock',100:'humour',102:'chanson',116:'ballad',130:'indie'};
 Object.assign(map,{'classic rock':'rock','rock & roll':'rock','progressive rock':'rock',grunge:'rock'});
 const ident=(s)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const tag=(b,i)=>String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]);
 const word=new TextDecoder('utf-8',{fatal:true});
 function decode(b,enc='utf-8'){try{return (enc==='utf-8'?word:new TextDecoder(enc)).decode(b).replace(/\0+$/,'').trim();}catch{return new TextDecoder('windows-1252').decode(b).replace(/\0+$/,'').trim();}}
 function guess(s){if(!s)return null;const normalized=ident(s);let known=Object.hasOwn(map,normalized)?map[normalized]:null;if(known)return known;
 const found=new Set();
 for(const x of normalized.split(/[\u0000;,/|]+/g)){
  let key=x.trim().replace(/^\((\d+)\)$/,'$1');
  key=Object.hasOwn(numbers,key)?numbers[key]:key;if(Object.hasOwn(map,key))found.add(map[key]);
 }
 return found.size===1?[...found][0]:null;}
 function readId3(b){
  const tags={},id3Map={TIT2:'INAM',TPE1:'IART',TCOP:'ICOP',TDRC:'ICRD',TYER:'ICRD',TCON:'IGNR',TSSE:'ISFT',TPUB:'IPUB',TSRC:'TSRC'};
  if(b.length<10||tag(b,0).slice(0,3)!=='ID3'||!(b[3]===3||b[3]===4)||b[5]&0xC0)return tags;
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),synch=i=>((b[i]&127)<<21)|((b[i+1]&127)<<14)|((b[i+2]&127)<<7)|(b[i+3]&127);
  const encs=['windows-1252','utf-16','utf-16be','utf-8'],comments=[];
  for(let i=10,limit=Math.min(b.length,10+synch(6),1048576);i+10<=limit;){
   const n=b[3]===4?synch(i+4):v.getUint32(i+4);if(!n||i+10+n>limit)break;
   const name=tag(b,i),typ=b[i+10],encoding=encs[typ],end=i+10+n;
   if(encoding&&b[i+9]===0&&n<=8192){
    const key=Object.hasOwn(id3Map,name)?id3Map[name]:null,text=()=>decode(b.subarray(i+11,end),encoding);
    if(key)tags[key]||=text();
    if(name==='TXXX'){
     const [label,...rest]=text().split('\0'),value=rest.join(' ').trim();
     if(value&&/^(software da fonte|source software|original application)$/i.test(label))comments.push(label+': '+value);
     if(value&&/^(source comment|provenance|origin)$/i.test(label))comments.push(value);
    }
    if(name==='COMM'&&n>4){
     const comment=decode(b.subarray(i+14,end),encoding).split('\0').filter(Boolean).join(': ').trim();if(comment)comments.push(comment);
    }
   }
   i=end;
  }
  if(comments.length)tags.ICMT=[...new Set(comments)].join(' | ').slice(0,8192);
  return tags;
 }
 function inspect(buf){
  const b=new Uint8Array(buf);if(b.length<12)return {genre:null,info:{}};
  const tags={},v=new DataView(buf);
  if(tag(b,0)==='RIFF'&&tag(b,8)==='WAVE'){
   for(let p=12;p+8<=b.length;){const n=v.getUint32(p+4,true),end=p+8+n,k=tag(b,p);if(end>b.length)break;
    if(k==='LIST'&&n>=4&&tag(b,p+8)==='INFO'&&n<=65536){for(let q=p+12;q+8<=end;){const len=v.getUint32(q+4,true),key=tag(b,q);if(q+8+len>end)break;
     if(['IGNR','INAM','IART','ICOP','ICMT','ISFT','ICRD','IPUB','TSRC'].includes(key)&&len<=(key==='ICMT'?16384:4096)){const value=decode(b.subarray(q+8,q+8+len));if(value)tags[key]=value;}
     q+=8+len+(len%2);
    }}else if(k.toLowerCase().trim()==='id3'&&n<=1048576){for(const [key,value] of Object.entries(readId3(b.subarray(p+8,end))))tags[key]||=value;}
    if(k.toLowerCase()==='axml'&&n<=65536){
     const m=decode(b.subarray(p+8,end)).match(/<([\w.-]+:)?identifier\b[^>]*>\s*ISRC:\s*([A-Z]{2}[A-Z0-9]{3}\d{7})\s*<\/\1identifier>/i);
     if(m)tags.TSRC||=m[2].toUpperCase();
    }
    p=end+(n%2);
   }
  }else Object.assign(tags,readId3(b));
  return {genre:guess(tags.IGNR),info:tags};
 }
 globalThis.B6LMetadata={inspect,guess};
})();
