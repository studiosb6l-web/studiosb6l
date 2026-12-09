let S=48000;const T=2*Math.PI,Q=8388607,LIMIT=360;
const configs=[
 ['Melodia','sine',0],['Apoios','velvet',12],['Baixo','bass',-12],['Percussão','beat',0],['Harmonia','velvet',7],['Ambiência','sine',12],['Pulso','pulse',0],['Textura','velvet',19],['Contramelodia','sine',7],
 ['Vln I','velvet',12],['Vln II','velvet',7],['Violas','velvet',0],['Violoncelos','bass',-12],['Contrabaixos','bass',-12],['Metais','brass',0],['Madeiras','sine',12],['Perc. orquestral','beat',0],['Coros','velvet',7],['Graves','bass',-24],['Harpa','pulse',12],['Flautas','sine',19],['Trompas','brass',7],['Ambiência','sine',24]
];
function wav(x,s=S){const pair=x instanceof Float32Array?[x,x]:x;let b=new ArrayBuffer(44+pair[0].length*6),v=new DataView(b); let str=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,s,true);v.setUint32(28,s*6,true);v.setUint16(32,6,true);v.setUint16(34,24,true);str(36,'data');v.setUint32(40,pair[0].length*6,true);const u=new Uint8Array(b);for(let i=0,o=44;i<pair[0].length;i++)for(let ch=0;ch<2;ch++){const q=Math.round(Q*Math.max(-1,Math.min(1,pair[ch][i])));u[o++]=q;u[o++]=q>>8;u[o++]=q>>16;}return b;}
function unpack24(bytes,start,n,ch){let d=new Float32Array(n);for(let i=0,o=start+3*ch;i<n;i++,o+=6)d[i]=(bytes[o]+(bytes[o+1]<<8)+(bytes[o+2]<<24>>8))/Q;return d;}
function fixture(){let x=new Float32Array(S*16),seq=[130.81,164.81,196,164.81,110,130.81,164.81,146.83,87.31,130.81,174.61,130.81,98,123.47,146.83,130.81];for(let i=0;i<x.length;i++){let t=i/S,b=Math.floor(t),u=t-b,f=seq[b],amp=Math.min(u/.035,1)*Math.exp(-u*2.7)*Math.min((1-u)/.055,1);let sound=Math.sin(T*f*t)+.21*Math.sin(T*2*f*t)+.08*Math.sin(T*3*f*t);x[i]=.32*amp*sound;if(b===4||b===10||b===13){x[i]+=.25*amp*(Math.sin(T*233.7*t)+Math.sin(T*277.3*t)+.7*Math.sin(T*346.5*t));}}return x}
function analyze(x){let frames=[],N=Math.round(S/4),stride=Math.round(S/6000);for(let p=0;p<x.length;p+=N){let len=Math.min(N,x.length-p),r=0;for(let i=0;i<len;i+=stride)r+=x[p+i]**2;r=Math.sqrt(r/Math.ceil(len/stride));let best=-1,f=130.81;const scores=[];for(let lag=12;lag<=76;lag++){let xy=0,a=0,b=0;for(let i=0;i<len-76*stride;i+=stride){let y=x[p+i],z=x[p+i+stride*lag];xy+=y*z;a+=y*y;b+=z*z;}scores[lag]=xy/Math.sqrt(a*b+1e-14);}for(let l=13;l<76;l++)if(scores[l]>=scores[l-1]&&scores[l]>scores[l+1]&&scores[l]-.002*l>best){best=scores[l]-.002*l;f=S/(stride*l);}const ms=69+12*Math.log2(f/440),m=Math.round(ms);frames.push({t:p/S,r,f:440*2**((m-69)/12),m,confidence:Math.max(0,best),detune:Math.abs(ms-m)});}
let energy=frames.map(v=>v.r),flux=energy.map((v,j)=>j?Math.max(0,v-energy[j-1]):0),period=2,win=0;for(let lag=2;lag<=6;lag++){let z=flux.slice(lag).reduce((a,v,i)=>a+v*flux[i],0)/(flux.length-lag||1);if(z>win){win=z;period=lag}}const bins=Array(12).fill(0);frames.forEach(v=>{if(v.confidence>.64)bins[((v.m%12)+12)%12]+=v.r});const root=bins.indexOf(Math.max(...bins));return {frames,bpm:Math.round(240/period),root,tonal:Math.max(...bins)>0}}
const simple=a=>a[0];
// Display analysis is deliberately independent of the legacy accompaniment
// estimator, so meters never change edit timing, synthesis, or exports.
function displayAnalysis(pair,rate){
 const win=Math.round(rate/4),n=pair[0].length,pitch=[],energy=[],classes=new Float64Array(12);
 for(let start=0;start<n;start+=win){
  const end=Math.min(n,start+win),length=end-start;
  let sl=0,sr=0,pl=0,pr=0;
  for(let i=start;i<end;i++){const l=pair[0][i],r=pair[1][i];sl+=l;sr+=r;pl+=l*l;pr+=r*r;}
  const varianceL=Math.max(0,pl/length-(sl/length)**2),varianceR=Math.max(0,pr/length-(sr/length)**2);
  const ch=varianceL>=varianceR?0:1,mean=(ch?sr:sl)/length,rms=Math.sqrt(Math.max(varianceL,varianceR));
  energy.push(Math.sqrt((pl+pr)/(2*length)));
  let estimate=null;
  if(rms>0.0001&&length>=rate*.06){
   const b=pair[ch],periods=[];let previous=-1,armed=false;
   for(let i=start+1;i<end;i++){
    const current=b[i]-mean,last=b[i-1]-mean;
    if(current < -rms*.12)armed=true;
    if(!armed||last>0||current<=0)continue;
    const crossing=i-1-last/(current-last);armed=false;
    if(previous>=0)periods.push(crossing-previous);
    previous=crossing;
   }
   if(periods.length>=4){
    const typical=periods.reduce((sum,v)=>sum+v,0)/periods.length,hz=rate/typical;
    const deviation=Math.sqrt(periods.reduce((sum,v)=>sum+(v/typical-1)**2,0)/periods.length);
    // Withhold unsupported or inconsistent pitch rather than show a harmonic.
    if(hz>=75&&hz<=1400&&deviation<.035){
     const note=Math.round(69+12*Math.log2(hz/440)),confidence=Math.max(0,1-deviation/.045);
     estimate={hz,note,confidence};
     classes[((note%12)+12)%12]+=rms*confidence;
    }
   }
  }
  pitch.push(estimate);
 }
 const onsets=[];
 for(let i=1;i<energy.length;i++)if(energy[i]>.003&&energy[i]>1.45*energy[i-1]&&energy[i]-energy[i-1]>.005)onsets.push(i);
 const gaps=onsets.slice(1).map((at,i)=>at-onsets[i]);
 const typicalGap=gaps.length>=3?[...gaps].sort((a,b)=>a-b)[Math.floor(gaps.length/2)]:0;
 const stablePulse=typicalGap>=2&&typicalGap<=6&&gaps.filter(g=>g===typicalGap).length>=Math.ceil(gaps.length*.75);
 const strongest=Math.max(...classes),total=classes.reduce((a,b)=>a+b,0);
 return {pitch,root:strongest>0&&strongest>=total*.4?classes.indexOf(strongest):null,bpm:stablePulse?Math.round(240/typicalGap):null};
}
function process(pair,mode,count,profile){const n0=pair[0].length,x=new Float32Array(n0);for(let i=0;i<n0;i++)x[i]=(pair[0][i]+pair[1][i])*.5;let a=analyze(x), n=profile==='faithful'?1:mode==='orch'?Math.max(3,Math.round(count*1.4)):count, models=mode==='orch'?configs.slice(9):configs.slice(0,9);let tracks=[{name:'Áudio original',data:pair[0],right:pair[1],flags:[],gain:1,rate:S}];
for(let k=0;k<n-1;k++){let [name,type,semi]=models[k],data=new Float32Array(x.length),fprev=130,previousAmp=0,phase=0,flags=[];
for(let j=0;j<a.frames.length;j++){let v=a.frames[j], t=v.t,harm=semi%12!==0, dense=v.r>.20||v.confidence<.67, quiet=v.r<.018;
let amt=quiet?0:dense?(harm?.13:.43):1;let duration=x.length/S;
const alert=!quiet&&(v.confidence<.66||((harm||type==='beat')&&v.r>.20));if(alert){let last=flags.at(-1),kind=v.confidence<.66?'Baixa confiança':type==='beat'?'Pulso incerto':'Densidade · risco harmónico';if(last&&last.kind===kind&&Math.abs(last.end-t)<.01)last.end=Math.min(t+.25,duration);else flags.push({start:t,end:Math.min(t+.25,duration),kind});}
const f=v.confidence>.54?v.f:fprev,oct=2**(semi/12), targetAmp=amt*Math.min(v.r*3,.75),ramp=Math.round(S*.035),start=Math.round(t*S);
for(let i=start,end=Math.min(x.length,i+Math.round(S/4));i<end;i++){const u=i/S,b=u%(60/a.bpm),pulse=Math.exp(-b*9)*Math.min(1,b*130);
 const m=Math.min(1,(i-start)/ramp),smooth=m*m*(3-2*m);
 const intro=Math.min(1,i/(.55*S)),head=intro*intro*(3-2*intro);
 const amp=(previousAmp+(targetAmp-previousAmp)*smooth)*head;
 const p=(phase+=T*(fprev+(f-fprev)*smooth)*oct/S);let signal=type==='velvet'?(.76*Math.sin(p)+.21*Math.sin(p*2)+.07*Math.sin(p*3))*(.92+.08*Math.sin(u*19)):
type==='bass'?Math.sin(p)+.15*Math.sin(2*p):type==='brass'?.6*Math.sin(p)+.24*Math.sin(p*2)+.12*Math.sin(p*3):type==='beat'?(Math.sin(2*Math.PI*62*u)*Math.exp(-b*24)+.19*Math.sin(u*8823)*Math.exp(-b*43))*Math.min(1,b*200):type==='pulse'?pulse*Math.sin(p):Math.sin(p);
data[i]=amp*signal;}fprev=f;previousAmp=targetAmp;}
tracks.push({name,data,flags,rate:S,pan:[0,-.32,.08,-.14,.36,-.43,.30,-.47,.45][k%9],gain:(profile==='film'?.23:profile==='natural'?.13:.17)/Math.sqrt(n-1)});}
return {...a,tracks,graphAnalysis:displayAnalysis(pair,S)}}
function channel(r,ch){return ch&&r.right?r.right:r.data;}
function level(r,ch){return r.gain*(r.pan?(ch===0?(r.pan>0?1-r.pan:1):(r.pan<0?1+r.pan:1)):1);}
function editedInPlace(out,r,s,e){for(const q of r.flags){if(!q.action||q.action==='manter')continue;const a=Math.round(q.start*r.rate),b=Math.round(q.end*r.rate),fade=Math.max(1,Math.min(Math.round(r.rate*.007),Math.floor((b-a)/4)));for(let i=Math.max(a,s);i<Math.min(b,e);i++)out[i-s]*=q.action==='cortar'?0:Math.max(0,1-Math.min(i-a,b-i-1)/fade);}return out;}
function editable(r,s=0,e=r.data.length,ch=0){return editedInPlace(channel(r,ch).slice(s,e),r,s,e);}
function headroom(tr){let bound=new Float32Array(tr[0].data.length),peak=0;for(let ch=0;ch<2;ch++){bound.fill(0);for(const r of tr){const d=channel(r,ch),g=level(r,ch);for(let i=0;i<bound.length;i++)bound[i]+=Math.abs(g*d[i]);}for(let v of bound)peak=Math.max(v,peak);}return peak?Math.min(1,0.7943/peak):1;}
function mixChannel(rows,gain,ch){const total=new Int32Array(rows[0].data.length);for(const r of rows){const a=editable(r,0,r.data.length,ch),g=level(r,ch)*gain*Q;for(let i=0;i<a.length;i++)total[i]+=Math.round(a[i]*g);}const master=new Float32Array(total.length);let peak=0;for(let i=0;i<total.length;i++){if(Math.abs(total[i])>Q)throw Error('O master excede o limite PCM.');master[i]=total[i]/Q;peak=Math.max(peak,Math.abs(master[i]));}return [master,peak];}
function renderSession(tr,gain){const stems=tr.map(r=>({...r,flags:r.flags.map(q=>({...q})),data:r.data,right:r.right})), a=mixChannel(stems,gain,0),b=mixChannel(stems,gain,1);return {master:[a[0],b[0]],stems,peak:Math.max(a[1],b[1]),rate:tr[0].rate,gain,length:a[0].length};}
function mix(tr,gain=headroom(tr)){return [mixChannel(tr,gain,0)[0],mixChannel(tr,gain,1)[0]];}
function approvedStem(r,gain,s=0,e=r.data.length){return [0,1].map(ch=>{const out=editable(r,s,e,ch),g=level(r,ch)*gain*Q;for(let i=0;i<out.length;i++)out[i]=Math.round(out[i]*g)/Q;return out;});}
function waveBins(r,width=640){
 const left=channel(r,0),right=channel(r,1),out=new Float32Array(width);
 for(let u=0;u<width;u++){
  let peak=0;const start=Math.floor(u*left.length/width),stop=Math.min(left.length,Math.max(start+1,Math.floor((u+1)*left.length/width)));
  for(let k=start;k<stop;k++)peak=Math.max(peak,Math.abs(left[k]),Math.abs(right[k]));
  out[u]=peak;
 }
 return out;
}
