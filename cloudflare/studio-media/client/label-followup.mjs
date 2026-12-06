export function sourceLevels(role,channels,mix) {
 const all=Math.max(...channels,0);
 return {
  voice:role==='voice'?all:role==='split'&&channels.length===2?channels[0]:null,
  instrument:role==='instrument'?all:role==='split'&&channels.length===2?channels[1]:null,
  mix,
 };
}
const enc=new TextEncoder();
const table=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);
 return i;
});
async function crc32(blob){
 const reader=blob.stream().getReader();
 let c=0xffffffff;
 try {
  for (;;) {
   const {done,value}=await reader.read();
   if(done)return (c^0xffffffff)>>>0;
   for(const byte of value)c=(c>>>8)^table[(c^byte)&255];
  }
 }finally{reader.releaseLock();}
}
export async function recordingBundle(files,date){
 // ZIP STORE: video is already compressed. Use Blob slices, not copies of whole video.
 const local=[],central=[];
 let offset=0,centralSize=0;
 const time=(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1);
 const day=((Math.max(1980,date.getFullYear())-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();
 for(const {name,data} of files){
  const filename=enc.encode(name),crc=await crc32(data);
  const a=new DataView(new ArrayBuffer(30)),b=new DataView(new ArrayBuffer(46));
  const short=(x,i,v)=>x.setUint16(i,v,true),long=(x,i,v)=>x.setUint32(i,v,true);
  long(a,0,0x04034b50);short(a,4,20);short(a,6,0x800);short(a,10,time);short(a,12,day);
  long(a,14,crc);long(a,18,data.size);long(a,22,data.size);short(a,26,filename.length);
  long(b,0,0x02014b50);short(b,4,20);short(b,6,20);short(b,8,0x800);
  short(b,12,time);short(b,14,day);long(b,16,crc);long(b,20,data.size);long(b,24,data.size);
  short(b,28,filename.length);long(b,42,offset);
  local.push(a.buffer,filename,data);central.push(b.buffer,filename);
  offset+=30+filename.length+data.size;centralSize+=46+filename.length;
 }
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);
 end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
 end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
 return new Blob([...local,...central,end.buffer],{type:'application/zip'});
}
