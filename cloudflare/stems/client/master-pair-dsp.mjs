import {previewLoudness,renderSom2030,waveEnvelope} from './som2030-dsp.mjs';
import {tonalIssues} from './som2030-tonal-qa.mjs';
const db=x=>x>0?20*Math.log10(x):-Infinity;
const amp=x=>10**(x/20);
const ceiling=-1.5,maxPeak=amp(ceiling-.06);
const plr=(p,l)=>Number.isFinite(p)&&Number.isFinite(l)?p-l:null;
const pair=n=>[new Float32Array(n),new Float32Array(n)];
function setGain(src,gain,dst){
 for(let c=0;c<2;c++)for(let i=0;i<src[c].length;i++)dst[c][i]=src[c][i]*gain;
 return dst;
}
function containPeaks(src,out,gain){
 const block=192,n=src[0].length,count=Math.ceil(n/block),atten=new Float32Array(count+2);
 const threshold=amp(ceiling-.25)/gain;
 for(let b=0;b<count;b++){
  let peak=0;
  for(let i=b*block;i<Math.min(n,(b+1)*block);i++)peak=Math.max(peak,Math.abs(src[0][i]),Math.abs(src[1][i]));
  atten[b+1]=Math.min(2,Math.max(0,db(peak/threshold)));
 }
 let max=0;
 for(let b=0;b<count;b++){
  const local=atten[b+1],a=amp(-Math.max(atten[b],local)),z=amp(-Math.max(local,atten[b+2]));
  max=Math.max(max,local);
  for(let i=b*block,j=0;i<Math.min(n,(b+1)*block);i++,j++){
   const t=j/block,s=gain*(a+(z-a)*t*t*(3-2*t));
   out[0][i]=src[0][i]*s;out[1][i]=src[1][i]*s;
  }
 }
 return max;
}
export function renderMasterPair(channels,{intensity=3,progress=()=>{}}={}){
 const [l,r=l]=channels,n=l?.length;
 if(channels.length>2||!(l instanceof Float32Array)||!(r instanceof Float32Array)||!n||n!==r.length||n>48000*360)
  throw new TypeError('Expected aligned mono or stereo 48 kHz PCM (up to six minutes).');
 for(let i=0;i<n;i++)if(!Number.isFinite(l[i])||!Number.isFinite(r[i]))throw new TypeError('Invalid PCM');
 const src=[l,r],measure=globalThis.B6LTruePeakExport.measure;
 const sourcePeak=measure(src),sourceTruePeakDbtp=db(sourcePeak),sourceLevel=previewLoudness(l,r),sourcePLR=plr(sourceTruePeakDbtp,sourceLevel);
 const level=Number.isInteger(intensity)&&intensity>=1&&intensity<=5?intensity:3;
 const program=sourcePeak>0&&sourceLevel>=-46;
 const safeGain=sourcePeak?maxPeak/sourcePeak:1;
 const masterWanted=program?amp(Math.min(2,Math.max(0,-11-sourceLevel))):1;
 const masterGain=(sourcePLR??0)>=10?masterWanted:Math.min(safeGain,masterWanted);
 progress(.08);
 const master=pair(n);
 let fast=0,slow=0;
 const attack=1-Math.exp(-1/(.007*48000)),release=1-Math.exp(-1/(.145*48000));
 const contour=program&&(sourcePLR??0)>=8;
 for(let i=0;i<n;i++){
  const power=(l[i]**2+r[i]**2)/2;fast+=attack*(power-fast);slow+=release*(power-slow);
  const extra=contour&&i>=7680?.055*Math.max(0,Math.min(1,(Math.sqrt(fast/Math.max(.000081,slow))-1.45)/1.8)):0;
  master[0][i]=l[i]*(1+extra);master[1][i]=r[i]*(1+extra);
 }
 const masterShapedPeak=contour?measure(master):sourcePeak;
 let masterApplied=masterGain,masterPeakLinear=0;
 if(contour&&(sourcePLR??0)>=10&&masterShapedPeak*masterGain>maxPeak){
  containPeaks(master,master,masterGain);
  masterPeakLinear=measure(master);
 }else{
  masterApplied=masterShapedPeak?Math.min(masterGain,maxPeak/masterShapedPeak):1;
  setGain(master,masterApplied,master);masterPeakLinear=masterShapedPeak*masterApplied;
 }
 if(masterPeakLinear>maxPeak){
  const safety=maxPeak/masterPeakLinear;setGain(master,safety,master);
  masterApplied*=safety;masterPeakLinear*=safety;
 }
 const masterLevel=previewLoudness(...master),masterPeak=db(masterPeakLinear);
 progress(.25);
 const shaped=program?renderSom2030(src,{intensity:level,progress:f=>progress(.25+.27*f)}):
  {channels:master,info:{lowGain:0,width:0,harshPeakReduction:0,dictionGain:0}};
 const post=shaped.info,out=pair(n),shapedPeak=amp(post.truePeakDbtp??masterPeak),shapedLevel=post.outputLevel??masterLevel;
 const subLimit=Number.isFinite(post.subPeakDbFS)?amp(-5.15-post.subPeakDbFS):Infinity;
 const targetLift=(sourcePLR??0)>=10?2.8+.4*(level-1):2.4;
 const desired=program?amp(Math.max(0,Math.min(4.2,Math.max(sourceLevel,Math.min(-10,sourceLevel+targetLift))-shapedLevel))):1;
 const gain=Math.min(subLimit,desired);
 let applied=gain,reduction=0,impactPeak;
 if(gain*shapedPeak>maxPeak&&program&&(sourcePLR??0)>=8){
  reduction=containPeaks(shaped.channels,out,gain);impactPeak=measure(out);
 }else{
  applied=shapedPeak>0?Math.min(gain,maxPeak/shapedPeak):1;setGain(shaped.channels,applied,out);impactPeak=shapedPeak*applied;
 }
 if(impactPeak>maxPeak){
  const safety=maxPeak/impactPeak;setGain(out,safety,out);applied*=safety;impactPeak*=safety;
 }
 const impactLevel=previewLoudness(...out);
 progress(.76);
 const issues=tonalIssues(src,out),masterIssues=contour?tonalIssues(src,master):[];
 progress(.94);
 const info=(profile,outputLevel,truePeakDbtp,extra)=>({
  ...extra,profile,intensity:profile==='som2030'?level:undefined,
  sourceLevel,outputLevel,sourceTruePeakDbtp,truePeakDbtp,
  peakToLoudnessDb:plr(truePeakDbtp,outputLevel),sourcePeakToLoudnessDb:sourcePLR,
  peakCeilingDbtp:ceiling,loudnessChangeDb:program?outputLevel-sourceLevel:null,
  loudnessLimited:program&&outputLevel<sourceLevel-.15
 });
 const result={
  master:{channels:master,info:info('master',masterLevel,masterPeak,{gainDb:db(masterApplied)}),tonalIssues:masterIssues,waveform:waveEnvelope(master)},
  impact:{channels:out,info:info('som2030',impactLevel,db(impactPeak),{
   ...post,gainDb:(post.gainDb??db(masterApplied))+db(applied),maxTransientReductionDb:reduction,
   subPeakDbFS:post.subPeakDbFS===undefined?undefined:post.subPeakDbFS+db(applied)
  }),tonalIssues:issues,waveform:waveEnvelope(out)}
 };
 progress(1);return result;
}
