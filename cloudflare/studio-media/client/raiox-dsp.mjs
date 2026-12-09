const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
const db = x => Math.max(-120, 10 * Math.log10(x));
const norm = v => clamp((v + 72) / 72);
const WINDOW = 4800, FFT = 1024, N_BANDS = 48;
const ydb = (v, h) => h * (1 - norm(v));
const dry = '#0d1622', gold = '#f3cc83', aqua = '#76c2c6', ink = '#e4eef5', line = '#385370';

function biquad([b0,b1,b2,a1,a2]) {
 let x1=0,x2=0,y1=0,y2=0;
 return x => {const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1;x1=x;y2=y1;y1=y;return y;};
}
// 48 kHz BS.1770 K-weighting, used for ungated 400 ms momentary loudness.
function kWeighted() {
 const shelf=biquad([1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,0.73248077421585]);
 const rlb=biquad([1,-2,1,-1.99004745483398,0.99007225036621]);
 return x=>rlb(shelf(x));
}
function spectrum(left,right,center) {
 const re=new Float64Array(FFT),im=new Float64Array(FFT);
 const start=Math.max(0,center-FFT/2);
 for(let i=0,j=0;i<FFT;i++){
  const w=.5-.5*Math.cos(2*Math.PI*i/FFT), k=start+i;
  // Pack the two real channels into one complex transform. Do not mix the
  // waveforms: a mono fold-down would cancel real stereo signal in antiphase.
  re[j]=w*(left[k]||0);im[j]=w*(right[k]||0);
  for(let bit=FFT>>1;bit;bit>>=1){j^=bit;if(j&bit)break;}
 }
 for(let step=2;step<=FFT;step*=2){
  const half=step/2;
  for(let k=0;k<half;k++){
   const r=Math.cos(-2*Math.PI*k/step),m=Math.sin(-2*Math.PI*k/step);
   for(let j=k;j<FFT;j+=step){
    const l=j+half,a=r*re[l]-m*im[l],b=r*im[l]+m*re[l];
    re[l]=re[j]-a;im[l]=im[j]-b;re[j]+=a;im[j]+=b;
   }
  }
 }
 return Array.from({length:N_BANDS},(_,i)=>{
  const bin=clamp(FFT*60*2**(i*7.5/(N_BANDS-1))/48000,1,FFT/2-2);
  const a=Math.floor(bin),mix=bin-a;
  // Mirrored bins recover the mean of the two channels' spectral powers:
  // |L|² + |R|² = (|Z[k]|² + |Z[N-k]|²)/2 for Z = FFT(L + iR).
  const power=k=>{
   const mirror=FFT-k;
   return (re[k]**2+im[k]**2+re[mirror]**2+im[mirror]**2)*4/FFT**2;
  };
  return power(a)*(1-mix)+power(a+1)*mix;
 });
}
const lerps=[.25,.5,.75].map(t=>[.5*t, .5*t*t, .5*t*t*t]);
// Four phases of cubic interpolation. This is an inter-sample estimate, not a certified meter.
function approxPeak(x,i,peak) {
 const a=x[i-1]??0,b=x[i],c=x[i+1]??0,d=x[i+2]??0;
 peak=Math.max(peak,Math.abs(b));
 if(1.25*Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d))<=peak)return peak;
 const p=c-a,q=2*a-5*b+4*c-d,r=3*(b-c)+d-a;
 for(const [t,t2,t3] of lerps)peak=Math.max(peak,Math.abs(b+p*t+q*t2+r*t3));
 return peak;
}
const pause = () => new Promise(resolve=>setTimeout(resolve,0));

export async function analysePcm(buffer,{signal,onProgress,longForm=false}={}) {
 if(buffer.sampleRate!==48000||!Number.isFinite(buffer.duration)||buffer.duration<=0||(!longForm&&buffer.duration>360)||
    ![1,2].includes(buffer.numberOfChannels))throw new Error(longForm?'Escolhe áudio mono ou estéreo.':'Escolhe áudio mono ou estéreo até seis minutos.');
 const left=buffer.getChannelData(0), mono=buffer.numberOfChannels===1, right=mono?left:buffer.getChannelData(1);
 const ks=[kWeighted(),kWeighted()],frames=[],wave=[], nWave=Math.min(480,left.length);
 let next=0, from=0;
 for(let j=0;j<nWave;j++){
  const end=Math.floor((j+1)*left.length/nWave);
  let min=0,max=0;
  for(;from<end;from++){min=Math.min(min,left[from],right[from]);max=Math.max(max,left[from],right[from]);}
  wave.push([min,max]);
 }
 for(let pos=0;pos<left.length;pos+=WINDOW){
  if(signal?.aborted)throw new DOMException('Cancelada','AbortError');
  const end=Math.min(left.length,pos+WINDOW);
  let l2=0,r2=0,lp=0,rp=0,cross=0,weight=0;
  for(let i=pos;i<end;i++){
   const l=left[i],r=right[i];
   l2+=l*l;r2+=r*r;cross+=l*r;
   lp=approxPeak(left,i,lp);
   if(!mono)rp=approxPeak(right,i,rp);
   const k=ks[0](l),q=mono?0:ks[1](r);
   weight+=k*k+q*q;
  }
  const size=end-pos;
  const spec=spectrum(left,right,Math.floor((pos+end)/2)),last=frames.at(-1), max=[...last?.max||[-120,-120]];
  const peak=[db(lp*lp),db(mono?lp*lp:rp*rp)];
  peak.forEach((v,i)=>{max[i]=Math.max(v,max[i]);});
  const flux=last?spec.reduce((sum,v,i)=>sum+Math.max(0,Math.sqrt(v)-Math.sqrt(last.spec[i])),0):0;
  const history=frames.slice(-3), denom=history.reduce((s,f)=>s+f.size,size);
  const lufs=denom>=19200?db(history.reduce((s,f)=>s+f.weight,weight)/denom)-.691:null;
  frames.push({level:[db(l2/size),db(r2/size)],peak,max,weight,size,spec,lufs,flux,
    balance:(r2-l2)/(l2+r2||1),corr:clamp(cross/(Math.sqrt(l2*r2)||1),-1,1),
    side:clamp((l2+r2-2*cross)/(2*(l2+r2)||1))});
  if(pos>=next){next=pos+48000;onProgress?.(end/left.length);await pause();}
 }
 onProgress?.(1);
 const fluxMax=frames.reduce((m,f)=>Math.max(m,f.flux),0)||1;
 return {buffer,frames,wave,mono,fluxMax};
}
export function audioFormat(bytes,name) {
 const a=new Uint8Array(bytes,0,Math.min(12,bytes.byteLength));
 if(/\.wav$/i.test(name)&&a.length===12&&a[0]===82&&a[1]===73&&a[2]===70&&a[3]===70&&
    a[8]===87&&a[9]===65&&a[10]===86&&a[11]===69)return 'WAV';
 if(/\.mp3$/i.test(name)&&a.length>=3&&((a[0]===73&&a[1]===68&&a[2]===51)||
    (a[0]===255&&(a[1]&224)===224&&(a[1]&6)===2)))return 'MP3';
 return null;
}
// Local processing: verify consecutive MPEG Layer III frames, not only a
// filename/MIME value or the ID3 tag already handled by audioFormat.
export function isMp3AnalysisInput(bytes) {
 const b=new Uint8Array(bytes);
 let offset=0;
 while(offset+10<=b.length&&b[offset]===73&&b[offset+1]===68&&b[offset+2]===51){
  const version=b[offset+3], flags=b[offset+5];
  if(version<2||version>4||[6,7,8,9].some(i=>b[offset+i]>=128))return false;
  const length=(b[offset+6]<<21)+(b[offset+7]<<14)+(b[offset+8]<<7)+b[offset+9];
  offset+=10+length+(version===4&&(flags&16)?10:0);
 }
 function frame(at){
  if(at+4>b.length||b[at]!==255||(b[at+1]&0xe6)!==0xe2)return null;
  const version=(b[at+1]>>3)&3,rateIndex=(b[at+2]>>2)&3,index=b[at+2]>>4;
  if(version===1||rateIndex===3||index===0||index===15)return null;
  const rate=[44100,48000,32000][rateIndex]/(version===3?1:version===2?2:4);
  const kbps=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:
   [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[index];
  return {version,rate,length:Math.floor((version===3?144000:72000)*kbps/rate)+((b[at+2]>>1)&1)};
 }
 const first=frame(offset),second=first&&frame(offset+first.length);
 return !!second&&second.version===first.version&&second.rate===first.rate&&offset+first.length+second.length<=b.length;
}
function cursor(c,w,h,p){c.fillStyle=gold;c.fillRect(clamp(w*p,0,w-2),0,2,h);}
function poly(c,v,w,h,color,scale=x=>clamp(x)){
 c.beginPath();v.forEach((y,i)=>{const a=i*w/Math.max(1,v.length-1),b=h-2-scale(y)*(h-4);if(i)c.lineTo(a,b);else c.moveTo(a,b);});
 c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
}
function text(c,s,x,y){c.fillStyle=ink;c.font='12px system-ui';c.fillText(s,x,y);}
const labelSets = [
 ['waveform','Forma de onda'],['listening-guide','Guia de escuta'],['true-peak','Pico real estimado (dBTP)'],
 ['spectrum','Espectro de frequências'],['spectrogram','Espectrograma'],['dynamics','Dinâmica da obra'],
 ['stereo-balance','Balanço estéreo'],['pulse','Pulsação e ataques'],['channel-level','Nível sonoro (RMS)'],
 ['loudness','Intensidade momentânea (LUFS)'],['stereo-field','Campo estéreo']
];
export function chartRenderers(a) {
 const {frames,wave,mono,fluxMax,buffer:{duration}}=a;
 const timeline=field=>Array.from({length:Math.min(480,frames.length)},(_,i)=>field(frames[Math.floor(i*frames.length/Math.min(480,frames.length))]));
 const dynamic=timeline(f=> (f.level[0]+f.level[1])/2), loudness=timeline(f=>f.lufs??-120), maxRms=Math.max(...dynamic);
 const at=t=>Math.min(frames.length-1,Math.floor(t*10+1e-8));
 return labelSets.map(([id,label],chart)=>({id,label,draw({ctx:c,width:w,height:h,time:t}){
  const i=at(t),f=frames[i],p=t/duration;
  c.fillStyle=dry;c.fillRect(0,0,w,h);c.fillStyle=line;
  c.fillRect(0,h/2,w,1);
  switch(chart){
   case 0:
    wave.forEach(([low,high],j)=>{const x=j*w/wave.length;c.fillStyle=x<w*p?gold:aqua;c.fillRect(x,h/2-high*h*.47,Math.max(1,w/wave.length),Math.max(1,(high-low)*h*.47));});cursor(c,w,h,p);break;
   case 1:
    // Equal-duration timeline overlaid with real signal density, not invented musical sections.
    for(let j=0;j<5;j++){c.fillStyle=j%2?'#253751':'#192940';c.fillRect(j*w/5,8,w/5-1,h-16);}
    poly(c,dynamic,w,h,aqua,norm);cursor(c,w,h,p);break;
   case 2:
    globalThis.B6LTruePeak?.draw(c,w,h,{current:mono?f.peak.slice(0,1):f.peak,maximum:mono?f.max.slice(0,1):f.max,channels:mono?['M']:['E','D']});break;
   case 3:
    f.spec.forEach((v,j)=>{const x=j*w/N_BANDS, y=ydb(db(v),h);c.fillStyle=j<18?gold:aqua;c.fillRect(x,y,Math.max(1,w/N_BANDS-1),h-y);});break;
   case 4:
    for(let j=0;j<60;j++){const row=frames[i-59+j];if(!row)continue;row.spec.forEach((v,k)=>{const q=norm(db(v));c.fillStyle='rgb('+[Math.round(13+234*q),Math.round(22+159*q),Math.round(34+77*q)].join(',')+')';c.fillRect(j*w/60,h-(k+1)*h/N_BANDS,w/60+1,h/N_BANDS+1);});}break;
   case 5:
    poly(c,dynamic,w,h,aqua,v=>clamp((v-maxRms+54)/54));cursor(c,w,h,p);break;
   case 6:
    c.fillStyle=line;c.fillRect(6,h/2-1,w-12,2);c.fillRect(w/2-1,h*.22,2,h*.56);
    c.beginPath();c.arc(w/2+f.balance*(w/2-10),h/2,Math.min(6,w/14),0,2*Math.PI);c.fillStyle=gold;c.fill();
    text(c,mono?'Mono':(f.balance*100).toFixed(0)+'%',8,h-7);break;
   case 7:
    poly(c,Array.from({length:61},(_,j)=>(frames[i-60+j]?.flux||0)/fluxMax),w,h,gold);break;
   case 8:
    f.level.slice(0,mono?1:2).forEach((v,j)=>{const z=h*(.25+j*.32);
     c.fillStyle=line;c.fillRect(10,z,w-20,8);c.fillStyle=j?aqua:gold;c.fillRect(10,z,(w-20)*norm(v),8);
     text(c,(mono?'M':j?'D':'E')+' '+v.toFixed(1),10,z-2);});break;
   case 9:
    poly(c,loudness,w,h,aqua,norm);cursor(c,w,h,p);
    text(c,f.lufs===null?'A medir':f.lufs<=-119?'Silêncio':f.lufs.toFixed(1)+' LUFS',6,15);break;
   case 10:
    c.fillStyle=line;c.fillRect(6,h/2-3,w-12,6);c.fillStyle=gold;c.fillRect(6,h/2-3,(w-12)*(1-f.side),6);
    c.fillStyle=aqua;c.fillRect(6+(w-12)*(1-f.side),h/2-3,(w-12)*f.side,6);
    text(c,mono?'Mono':'M/S '+Math.round((1-f.side)*100)+'/'+Math.round(f.side*100),6,15);
    if(!mono)text(c,'r '+f.corr.toFixed(2),6,h-6);break;
  }
 }}));
}
