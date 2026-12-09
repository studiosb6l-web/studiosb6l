import './true-peak.js';
const SR=48000;
const sos={
 sub:[[5.230556977449183e-6,1.0461113954898366e-5,5.230556977449183e-6,-1.9958047406299189,.9958639369302441],[1,-2,1,-1.9976493605080718,.9976681589277586]],
 relief:[[.024009878016529637,.048019756033059274,.024009878016529637,-1.3191374231282078,.7465175402123468],[1,-2,1,-1.6295214335873818,.8203292587469496]],
 presence:[[.9857556104129401,-1.9715112208258803,.9857556104129401,-1.9713083078977585,.9717141337540026]],
 anchor:[[.000030707695483742844,.00006141539096748569,.000030707695483742844,-1.9842651104561944,.9843879412381293]],
 beat:[[2.7895836012556806e-5,5.579167202511361e-5,2.7895836012556806e-5,-1.9901131899282338,.9904227462149793],[1,-2,1,-1.9945464431559359,.9946430804507934]],
 diction:[[.011857682643241156,.023715365286482312,.011857682643241156,-1.6786294003271058,.8061379771355109],[1,-2,1,-1.849991569579837,.8889717316762671]]
};
const db=x=>x>0?20*Math.log10(x):-Infinity;
const amp=x=>10**(x/20);
const clip=(x,l,h)=>Math.max(l,Math.min(h,x));
function apply(arr,sections,backward=false){
 for(const [b0,b1,b2,a1,a2] of sections){
  let z1=0,z2=0,n=arr.length;
  for(let k=0;k<n;k++){
   const j=backward?n-k-1:k, x=arr[j], y=b0*x+z1;
   z1=b1*x-a1*y+z2;z2=b2*x-a2*y;arr[j]=y;
  }
 }
 return arr;
}
function zeroPhase(arr,sections){
 // Reflect the endpoints; do not loop the end of one song into its beginning.
 const n=arr.length,p=Math.min(n-1,2048),work=new Float32Array(n+2*p);
 for(let i=0;i<p;i++){work[p-1-i]=2*arr[0]-arr[i+1];work[p+n+i]=2*arr[n-1]-arr[n-2-i];}
 work.set(arr,p);apply(apply(work,sections),sections,true);arr.set(work.subarray(p,p+n));return arr;
}
function peak(xs){let m=0;for(let i=0;i<xs.length;i++)m=Math.max(m,Math.abs(xs[i]));return m;}
export function bandPeak(l,r){
 const v=new Float32Array(l.length);
 for(let i=0;i<v.length;i++)v[i]=(l[i]+r[i])*.5;
 return peak(apply(v,sos.sub));
}
const bandPass=(hz,q)=>{
 const w=2*Math.PI*hz/SR,c=Math.cos(w),a=Math.sin(w)/(2*q);
 return [[a/(1+a),0,-a/(1+a),-2*c/(1+a),(1-a)/(1+a)]];
};
const punchBand=bandPass(115,.78);
// The RAIO-X pair controls strong sub events before raising the rest of the mix.
export function makeSubHeadroom(channels, projectedGain, measuredSubDb){
 const [l,r]=channels,n=l.length;
 if(!Number.isFinite(measuredSubDb)||db(projectedGain)+measuredSubDb<=-5.15)return null;
 const low=new Float32Array(n);
 for(let i=0;i<n;i++)low[i]=(l[i]+r[i])*.5;
 const meter=apply(low.slice(),sos.sub);
 zeroPhase(low,sos.sub);
 const frame=480, count=Math.ceil(n/frame),cut=new Float32Array(count+2);
 const threshold=amp(-5.65)/projectedGain;
 for(let b=0;b<count;b++){
  let peak=0;
  for(let i=b*frame;i<Math.min(n,(b+1)*frame);i++)peak=Math.max(peak,Math.abs(meter[i]));
  cut[b+1]=Math.max(cut[b]*.88,clip(1-threshold/Math.max(1e-12,peak),0,.58));
 }
 for(let b=count;b>0;b--)cut[b]=Math.max(cut[b],cut[b+1]*.82);
 for(let b=0;b<count;b++){
  const a=Math.max(cut[b],cut[b+1]),z=Math.max(cut[b+1],cut[b+2]);
  for(let i=b*frame,j=0;i<Math.min(n,(b+1)*frame);i++,j++){
   const t=j/frame,v=low[i]*(a+(z-a)*t*t*(3-2*t));
   l[i]-=v;r[i]-=v;
  }
 }
 return bandPeak(l,r);
}
const block=960;
// Stereo preview loudness based on ITU-R BS.1770 K weighting and gating.
export function previewLoudness(L,R){
 const groups=[],last=[0,0,0,0];
 let z00=0,z01=0,z10=0,z11=0,u00=0,u01=0,u10=0,u11=0;
 let cell=0,all=0,g=0;
 for(let i=0;i<L.length;i++){
  const l=L[i],r=R[i],a=1.53512485958697*l+z00,b=1.53512485958697*r+z10;
  z00=-2.69169618940638*l+1.69065929318241*a+z01;z01=1.19839281085285*l-.73248077421585*a;
  z10=-2.69169618940638*r+1.69065929318241*b+z11;z11=1.19839281085285*r-.73248077421585*b;
  const x=a+u00,y=b+u10;
  u00=-2*a+1.99004745483398*x+u01;u01=a-.99007225036621*x;
  u10=-2*b+1.99004745483398*y+u11;u11=b-.99007225036621*y;
  const power=x*x+y*y;cell+=power;all+=power;
  if((i+1)%4800===0){
   last[g%4]=cell;cell=0;g++;
   if(g>=4)groups.push((last[0]+last[1]+last[2]+last[3])/19200);
  }
 }
 const dbL=p=>p>0?-.691+10*Math.log10(p):-Infinity;
 if(groups.length===0)return dbL(all/L.length);
 const valid=groups.filter(v=>dbL(v)>-70);
 if(!valid.length)return -Infinity;
 const relative=valid.reduce((a,b)=>a+b,0)/valid.length*.1;
 const passes=valid.filter(n=>n>relative);
 return dbL(passes.reduce((a,b)=>a+b,0)/passes.length);
}
export function renderSom2030(channels,{progress=()=>{},intensity=3,stageImpact=false}={}){
 const level=Number.isInteger(intensity)&&intensity>=1&&intensity<=5?intensity:3;
 const strength=[.55,.78,1,1.14,1.27][level-1];
 const [L,R=L]=channels,n=L?.length;
 if (!(L instanceof Float32Array)||!(R instanceof Float32Array)||!n||n!==R.length||n>SR*360)
  throw new TypeError('Som 2030 requires aligned mono or stereo PCM (up to six minutes).');
 let inputPeak=0,centerEnergy=0,sideEnergy=0;
 for(let i=0;i<n;i++){
  const l=L[i],r=R[i];if(!Number.isFinite(l)||!Number.isFinite(r))throw new TypeError('Invalid PCM.');
  inputPeak=Math.max(inputPeak,Math.abs(l),Math.abs(r));
  centerEnergy+=(l+r)**2;sideEnergy+=(l-r)**2;
 }
 const sourceLevel=previewLoudness(L,R);
 const inputSub=bandPeak(L,R);
 const lowGain=inputSub<1e-7?0:.64*strength*clip((-6-db(inputSub))/4,0,1);
 const sideRatio=sideEnergy/Math.max(centerEnergy,1e-14);
 const width=sideRatio<1e-8||sideRatio>=.56?0:.34*strength*clip((.56-sideRatio)/.14,0,1);
 const info={intensity:level,lowGain:0,width,harshPeakReduction:0,dictionGain:0,sourceLevel,subTargetDbFS:-5.15,sourceSubDbFS:db(inputSub),punchGain:0};
 if(inputPeak===0)return {channels:[L.slice(),R.slice()],unchanged:true,info:{...info,subPeakDbFS:-Infinity,truePeakDbtp:-Infinity,outputLevel:-Infinity}};
 let l=L.slice(),r=R.slice();progress(.08);
 let temp=new Float32Array(n);
 if(lowGain||stageImpact){
  // Do not lift a steady tone or quiet background. Nearby percussion
  // transients open the boost briefly, while the underlying mix is left in place.
  let trigger=new Float32Array(n);
  for(let i=0;i<n;i++)trigger[i]=temp[i]=(L[i]+R[i])*.5;
  const punch=stageImpact?zeroPhase(trigger.slice(),punchBand):null;
  apply(trigger,sos.beat);zeroPhase(temp,sos.sub);
  let fast=0,slow=0,held=0;
  const attack=1-Math.exp(-1/(.012*SR)),background=1-Math.exp(-1/(.18*SR)),release=1-Math.exp(-1/(.080*SR));
  for(let i=0;i<n;i++){
   const p=trigger[i]**2;fast+=attack*(p-fast);slow+=background*(p-slow);
   // Warm up the baseline before arming the detector.
   const hit=i<.16*SR?0:clip((Math.sqrt(fast)/Math.max(.009,Math.sqrt(slow))-1.22)/1.44,0,1);
   held+=(hit-held)*(hit>held?attack:release);
   const boost=lowGain*held,body=punch?held*.48*strength:0;
   const extra=temp[i]*boost+(punch?punch[i]*body:0);
   if(punch&&Math.abs(punch[i]*body)>1e-6)info.punchGain=Math.max(info.punchGain,body);
   if(Math.abs(extra)>1e-6)info.lowGain=Math.max(info.lowGain,boost);
   l[i]+=extra;r[i]+=extra;
  }
  trigger=null;
 }
 if(width){
  for(let i=0;i<n;i++)temp[i]=(L[i]-R[i])*.5;
  apply(temp,sos.presence);
  for(let i=0;i<n;i++){const v=temp[i]*width;l[i]+=v;r[i]-=v;}
 }
 if(sideRatio>=1e-8){
  for(let i=0;i<n;i++)temp[i]=(L[i]-R[i])*.5;
  apply(temp,sos.anchor);
  for(let i=0;i<n;i++){const v=temp[i]*.60*strength;l[i]-=v;r[i]+=v;}
 }
 // A small centre lift in the articulation band, not a broadband treble lift.
 for(let i=0;i<n;i++)temp[i]=(L[i]+R[i])*.5;
 zeroPhase(temp,sos.diction);
 let dictionPower=0;
 const dictionStep=1-Math.exp(-1/(.030*SR));
 for(let i=0;i<n;i++){
  const x=temp[i];dictionPower+=dictionStep*(x*x-dictionPower);
  const gain=(stageImpact?.15:.09)*strength*clip((db(Math.sqrt(dictionPower))+50)/27,0,1),v=x*gain;
  info.dictionGain=Math.max(info.dictionGain,gain);l[i]+=v;r[i]+=v;
 }
 progress(.25);
 temp.set(L);zeroPhase(temp,sos.relief);
 let other=R.slice();zeroPhase(other,sos.relief);
 let last=0;
 for(let k=0;k<n;k+=block){
  const count=Math.min(block,n-k);let sum=0;
  for(let i=k;i<k+count;i++)sum+=(temp[i]**2+other[i]**2)*.5;
  const next=clip((db(Math.sqrt(sum/count))+37)/13,0,1)*.25*strength;
  info.harshPeakReduction=Math.max(info.harshPeakReduction,next);
  for(let j=0;j<count;j++){
   const i=j+k,g=last+(next-last)*(j+.5)/count;
   l[i]-=temp[i]*g;r[i]-=other[i]*g;
  }
  last=next;
 }
 temp=null;other=null;progress(.50);
 const truePeak=globalThis.B6LTruePeakExport.measure([l,r]),subPeak=bandPeak(l,r);
 const gain=Math.min(1,amp(-2.2)/Math.max(truePeak,1e-12),amp(-5.15)/Math.max(subPeak,1e-12));
 if(gain<1){for(let i=0;i<n;i++){l[i]*=gain;r[i]*=gain;}}
 info.gainDb=db(gain);info.truePeakDbtp=db(truePeak*gain);info.subPeakDbFS=db(subPeak*gain);info.outputLevel=previewLoudness(l,r);
 const unchanged=gain===1&&info.lowGain===0&&info.dictionGain===0&&width===0&&info.harshPeakReduction===0&&sideRatio<1e-8;
 progress(1);return {channels:[l,r],unchanged,info};
}
export function waveEnvelope(channels,count=180){
 const [l,r=l]=channels,n=l.length,out=[];
 for(let b=0;b<count;b++){
  const a=Math.floor(b*n/count),z=Math.min(n,Math.max(a+1,Math.floor((b+1)*n/count)));
  let lo=0,hi=0;
  for(let i=a;i<z;i++){lo=Math.min(lo,l[i],r[i]);hi=Math.max(hi,l[i],r[i]);}
  out.push([lo,hi]);
 }
 return out;
}

// A reversible, stereo-linked notch proposal. Only the reported interval,
// only the selected frequency. This is a listening choice, not restoration of missing data.
export function suggestTonalReduction(channels,issue,previous={}){
 const [l,r]=channels,n=l.length,f=Number(issue?.frequencyHz);
 if(!(l instanceof Float32Array)||!(r instanceof Float32Array)||r.length!==n||
    !Number.isFinite(f)||f<37||f>4200||!Number.isFinite(issue?.fromSeconds)||
    !Number.isFinite(issue?.runSeconds)||issue.runSeconds<=0)throw new TypeError('Invalid tonal repair.');
 const from=Math.max(0,Math.floor(issue.fromSeconds*SR));
 const end=Math.min(n,Math.ceil((issue.fromSeconds+issue.runSeconds+1)*SR));
 if(end<=from)throw new TypeError('Invalid tonal review region.');
 const pad=Math.min(4096,from),z=Math.min(n,end+4096),a=from-pad;
 const radians=2*Math.PI*f/SR,Q=clip(f/Math.max(3,.016*f),9,64);
 const alpha=Math.sin(radians)/(2*Q);
 const section=[[alpha/(1+alpha),0,-alpha/(1+alpha),-2*Math.cos(radians)/(1+alpha),(1-alpha)/(1+alpha)]];
 const edge=Math.max(1,Math.min(Math.round(.22*SR),Math.floor((end-from)/2)));
 const out=channels.map(ch=>{
  const y=ch.slice(),narrow=ch.slice(a,z);zeroPhase(narrow,section);
  for(let n=from;n<end;n++){
   const ramp=Math.min(1,(n-from)/edge,(end-n)/edge);
   const env=.40*Math.sin(ramp*Math.PI/2)**2;
   y[n]-=env*narrow[n-a];
  }
  return y;
 });
 const truePeak=globalThis.B6LTruePeakExport.measure(out),subPeak=bandPeak(out[0],out[1]);
 const gain=Math.min(1,amp(-2.2)/Math.max(truePeak,1e-12),amp(-5.15)/Math.max(subPeak,1e-12));
 if(gain<1)for(const y of out)for(let i=0;i<y.length;i++)y[i]*=gain;
 return {channels:out,unchanged:false,info:{...previous,outputLevel:previewLoudness(...out),truePeakDbtp:db(truePeak*gain),subPeakDbFS:db(subPeak*gain)},
  correction:{frequencyHz:f,fromSeconds:from/SR,toSeconds:end/SR,maxReductionDb:db(.60)}};
}
