(() => {
 'use strict';
 const pcm16=v=>Math.round(Math.max(-1,Math.min(1,v))*32767);
 const utf8=new TextEncoder();
 const text=(s)=>globalThis.stemT?.(s)??s;
 const delay=576;
 const ascii=(s)=>utf8.encode(s);
 const u32=(n)=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
 const sync=(n)=>[n>>>21&127,n>>>14&127,n>>>7&127,n&127];
 const frame=(tag,value)=>{
  const raw=utf8.encode(String(value));return new Uint8Array([...ascii(tag),...sync(raw.length+1),0,0,3,...raw]);
 };
 function id3(s){
  const source=s.exportInfo||s.sourceInfo||{},map={INAM:'TIT2',IART:'TPE1',ICOP:'TCOP',ICRD:'TDRC',IGNR:'TCON'};
  const frames=[frame('TSSE','WWW.STUDIOSB6L.COM')];
  for(const [key,tag] of Object.entries(map))if(source[key])frames.push(frame(tag,source[key]));
  if(source.ISFT&&source.ISFT!=='WWW.STUDIOSB6L.COM')frames.push(frame('TXXX','Software da fonte\0'+source.ISFT));
  if(source.ICMT)frames.push(frame('TXXX','Source comment\0'+source.ICMT));
  if(source.exportNote)frames.push(frame('TXXX','Export note\0'+source.exportNote));
  return new Blob([new Uint8Array([...ascii('ID3'),4,0,0,...sync(frames.reduce((n,a)=>n+a.length,0))]),...frames]);
 }
 function info(parts,rate,frames){
  let bytes=0,count=0;
  // Validate all frame headers, insist on MPEG-1 Layer III CBR 320 kbps stereo.
  for(const part of parts)for(let p=0;p<part.length;){
   const b=part.subarray(p,p+4),expectedRate=rate===48000?1:0;
   if(b.length!==4||b[0]!==255||(b[1]&254)!==250||(b[2]>>>4)!==14||((b[2]>>>2)&3)!==expectedRate||(b[3]>>>6)===3)throw Error(text('A codificação local não devolveu MP3 estéreo CBR de 320 kbps.'));
   const len=Math.floor(144*320000/rate)+((b[2]>>>1)&1);
   bytes+=len;p+=len;count++;if(p>part.length)throw Error(text('A codificação local devolveu um MP3 incompleto.'));
  }
  const pad=count*1152-delay-frames;
  if(!count||pad<0||pad>=4096)throw Error(text('A codificação local não preservou a duração da faixa.'));
  const head=new Uint8Array(Math.floor(144*320000/rate));
  head.set([255,251,224|(rate===48000?4:0),0]);
  const o=36,l=o+16;
  head.set(ascii('Info'),o);head.set(u32(3),o+4);head.set(u32(count),o+8);head.set(u32(bytes+head.length),o+12);
  head.set(ascii('LAME3.100'),l);
  head.set([delay>>4,((delay&15)<<4)|(pad>>8),pad&255],l+21);
  return head;
 }
 async function encode(snapshot,{signal,range=[0,snapshot.length],gain=1}={}){
  const [a,b]=range,rate=snapshot.rate;
  const encoder=globalThis.lamejs?.Mp3Encoder;
  if(typeof encoder!=='function'||![44100,48000].includes(rate)||a<0||b<=a||b>snapshot.length||!Number.isFinite(gain)||gain<=0||gain>1)throw Error(text('MP3 indisponível neste navegador sem enviar áudio. O WAV continua disponível.'));
  const enc=new encoder(2,rate,320),step=1152,L=new Int16Array(step),R=new Int16Array(step);
  let yieldAt=performance.now()+50;
  // LAME emits complete frames per caller block. Accumulate in 256 KiB
  // groups in the enclosing helper, not one JS object per frame.
  const chunks=[];let pile=[],size=0;
  const push=raw=>{if(!raw.length)return;pile.push(raw);size+=raw.length;if(size>=262144)flush();};
  const flush=()=>{if(!size)return;const block=new Uint8Array(size);let offset=0;for(const raw of pile){block.set(raw,offset);offset+=raw.length;}chunks.push(block);pile=[];size=0;};
  for(let i=a;i<b;i+=step){
   if(signal?.aborted)throw new DOMException('Aborted','AbortError');
   const n=Math.min(step,b-i);
   for(let j=0;j<n;j++){L[j]=pcm16(snapshot.master[0][i+j]*gain);R[j]=pcm16(snapshot.master[1][i+j]*gain);}
   push(enc.encodeBuffer(L.subarray(0,n),R.subarray(0,n)));
   if(performance.now()>=yieldAt){await new Promise(r=>setTimeout(r,0));yieldAt=performance.now()+50;}
  }
  push(enc.flush());flush();
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  return new Blob([id3(snapshot),info(chunks,rate,b-a),...chunks],{type:'audio/mpeg'});
 }
 if(typeof globalThis.lamejs?.Mp3Encoder==='function')globalThis.B6LLocalMp3={encode};
})();
