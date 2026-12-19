const enc=new TextEncoder(), text=s=>enc.encode(s);
const sync=n=>[n>>>21&127,n>>>14&127,n>>>7&127,n&127];
function chunk(tag,body){let out=new Uint8Array(8+body.length+(body.length&1));out.set(text(tag));new DataView(out.buffer).setUint32(4,body.length,true);out.set(body,8);return out;}
function join(a){const out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let o=0;for(const x of a){out.set(x,o);o+=x.length;}return out;}
export function metadata(title,isrc,confirmed){
 title=title.trim();isrc=isrc.trim().toUpperCase().replaceAll('-','');
 if(!title||title.length>150||/[\x00-\x1f\x7f]/.test(title)||!confirmed||!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc))throw Error('Confirma o título e o ISRC completo desta versão.');
 return {title,isrc,filename:title.replace(/[<>:"/\\|?*]/g,'_')+' - '+isrc};
}
export function wavHeader(frames,{title,isrc}){
 const fmt=new Uint8Array(16),v=new DataView(fmt.buffer);
 v.setUint16(0,1,true);v.setUint16(2,2,true);v.setUint32(4,48000,true);v.setUint32(8,288000,true);v.setUint16(12,6,true);v.setUint16(14,24,true);
 const info=chunk('LIST',join([text('INFO'),...Object.entries({INAM:title,IART:'BANDA 6 LATINOS',IPUB:'STUDIOS B6L'}).map(([k,s])=>chunk(k,text(s+'\0')))]));
 const axml=chunk('axml',text('<ebucore:ebuCoreMain xmlns:ebucore="urn:ebu:metadata-schema:ebuCore_2012" xmlns:dc="http://purl.org/dc/elements/1.1/"><ebucore:coreMetadata><ebucore:identifier formatLabel="ISRC"><dc:identifier>ISRC:'+isrc+'</dc:identifier></ebucore:identifier></ebucore:coreMetadata></ebucore:ebuCoreMain>'));
 const head=join([text('RIFF'),new Uint8Array(4),text('WAVE'),chunk('fmt ',fmt),info,axml,text('data'),new Uint8Array(4)]);
 const d=new DataView(head.buffer);d.setUint32(4,head.length+frames*6-8,true);d.setUint32(head.length-4,frames*6,true);
 return head;
}
function id3({title,isrc}){
 const frames=Object.entries({TIT2:title,TPE1:'BANDA 6 LATINOS',TPUB:'STUDIOS B6L',TSRC:isrc}).map(([k,s])=>{const b=text(s);return join([text(k),new Uint8Array([...sync(b.length+1),0,0,3]),b]);});
 const body=join(frames);return join([text('ID3'),new Uint8Array([4,0,0,...sync(body.length)]),body]);
}
function mp3Info(frames,bytes,samples){
 const delay=576,pad=frames*1152-delay-samples;if(!frames||pad<0||pad>=4096)throw Error('Duração MP3 inválida.');
 const h=new Uint8Array(960),d=new DataView(h.buffer);h.set([255,251,228,0]);h.set(text('Info'),36);d.setUint32(40,3);d.setUint32(44,frames);d.setUint32(48,bytes+h.length);
 h.set(text('LAME3.100'),52);h.set([delay>>4,((delay&15)<<4)|(pad>>8),pad&255],73);return h;
}
export function makeOutput(format,frames,meta){
 const wav=format==='wav';if(!wav&&format!=='mp3')throw Error('Formato inválido.');
 const parts=wav?[wavHeader(frames,meta)]:[], group=[];let used=0,bytes=0,nframes=0,total=0;
 const flush=()=>{if(group.length)parts.push(join(group));group.length=0;used=0;};
 const s16=v=>Math.round(Math.min(1,Math.max(-1,v))*32767),s24=v=>Math.round(Math.min(1,Math.max(-1,v))*8388607);
 const mp3=wav?null:new globalThis.lamejs.Mp3Encoder(2,48000,320);
 const add=b=>{if(!b.length)return;const u=new Uint8Array(b);for(let i=0;i<u.length;){if(u[i]!==255||(u[i+1]&254)!==250||(u[i+2]>>>4)!==14||((u[i+2]>>>2)&3)!==1||(u[i+3]>>>6)===3)throw Error('A codificação MP3 não respeitou 320 kbps estéreo.');i+=960+(u[i+2]>>1&1);nframes++;if(i>u.length)throw Error('MP3 incompleto.');}bytes+=u.length;group.push(u);used+=u.length;if(used>262144)flush();};
 return {push(l,r){total+=l.length;if(wav){const out=new Uint8Array(l.length*6);for(let i=0,p=0;i<l.length;i++)for(const a of [s24(l[i]),s24(r[i])]){out[p++]=a;out[p++]=a>>8;out[p++]=a>>16;}parts.push(out);}
 else{const x=new Int16Array(1152),y=new Int16Array(1152);for(let i=0;i<l.length;i+=1152){const n=Math.min(1152,l.length-i);for(let j=0;j<n;j++){x[j]=s16(l[i+j]);y[j]=s16(r[i+j]);}add(mp3.encodeBuffer(x.subarray(0,n),y.subarray(0,n)));}}
 }, finish(){if(total!==frames)throw Error('Duração da exportação incorreta.');if(!wav){add(mp3.flush());flush();parts.unshift(id3(meta),mp3Info(nframes,bytes,frames));}return new Blob(parts,{type:wav?'audio/wav':'audio/mpeg'});}};
}
