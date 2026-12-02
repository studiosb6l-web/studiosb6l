// Require two complete, consistent MPEG Layer III frames, beyond any bounded ID3 tag.
function frame(data,offset){
 if(offset+4>data.length||data[offset]!==255||(data[offset+1]&224)!==224)return null;
 const version=(data[offset+1]>>3)&3,layer=(data[offset+1]>>1)&3,rateIndex=(data[offset+2]>>2)&3,bitIndex=data[offset+2]>>4;
 if(version===1||layer!==1||rateIndex===3||bitIndex===0||bitIndex===15)return null;
 const rates=version===3?[44100,48000,32000]:version===2?[22050,24000,16000]:[11025,12000,8000];
 const bitrates=version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
 const length=Math.floor((version===3?144:72)*bitrates[bitIndex]*1000/rates[rateIndex])+((data[offset+2]>>1)&1);
 return offset+length<=data.length?{length,version,rateIndex}:null;
}
export function validArtistMp3(data){
 if(!(data instanceof Uint8Array)||data.length<8||data.length>20000000)return false;
 let offset=0;
 if(data[0]===73&&data[1]===68&&data[2]===51){
  if(data.length<10||![2,3,4].includes(data[3])||data[4]===255||!data.subarray(6,10).every(v=>v<128))return false;
  const size=data[6]*2097152+data[7]*16384+data[8]*128+data[9];
  offset=10+size+(data[3]===4&&(data[5]&16)?10:0);
 }
 const first=frame(data,offset);if(!first)return false;
 const second=frame(data,offset+first.length);
 return !!second&&first.version===second.version&&first.rateIndex===second.rateIndex;
}
