import {bandPeak,makeSubHeadroom,previewLoudness,renderSom2030,waveEnvelope} from './som2030-dsp.mjs';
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
// Stereo-linked lookahead; only peaks and their immediate neighbourhood are
// reduced. A slower release avoids repeating low-frequency gain modulation.
function containPeaks(src,out,gain,depth){
 const block=192,n=src[0].length,count=Math.ceil(n/block);
 const atten=new Float32Array(count+2);
 const peaks=new Float32Array(count);
 globalThis.B6LTruePeakExport.measure(src,{size:block,peaks});
 const threshold=amp(ceiling-.32)/gain;
 let max=0;
 for(let b=0;b<count;b++){
  const reduction=Math.min(depth,Math.max(0,db(peaks[b]/threshold)));
  max=Math.max(max,reduction);
  atten[b+1]=Math.max(reduction,atten[b]*.88);
 }
 for(let b=count;b>0;b--)atten[b]=Math.max(atten[b],atten[b+1]*.70);
 for(let b=0;b<count;b++){
  const local=atten[b+1],a=amp(-Math.max(atten[b],local)),z=amp(-Math.max(local,atten[b+2]));
  for(let i=b*block,j=0;i<Math.min(n,(b+1)*block);i++,j++){
   const t=j/block,s=gain*(a+(z-a)*t*t*(3-2*t));
   out[0][i]=src[0][i]*s;out[1][i]=src[1][i]*s;
  }
 }
 return max;
}
// The target is relative to each source, not a fixed platform volume.
function fit(src,out,peak,gain,depth){
 const measure=globalThis.B6LTruePeakExport.measure;
 let applied=gain,reduction=0,actual;
 if(depth>0&&gain*peak>maxPeak){
  reduction=containPeaks(src,out,gain,depth);
  actual=measure(out);
 }else{
  applied=peak>0?Math.min(gain,maxPeak/peak):1;
  actual=peak*applied;setGain(src,applied,out);
 }
 if(actual>maxPeak){
  const safety=maxPeak/actual;setGain(out,safety,out);
  applied*=safety;actual*=safety;
 }
 return {applied,reduction,peak:db(actual)};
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
 const crest=sourcePLR??0;
 // Do not chase loudness on already flattened or clipped masters.
 const dynamic=program&&crest>=7.0;
 const masterWanted=program?amp(Math.max(0,Math.min(2.0,-8.0-sourceLevel))):1;
 progress(.08);
 const master=pair(n);
 let fast=0,slow=0;
 const attack=1-Math.exp(-1/(.007*48000)),release=1-Math.exp(-1/(.145*48000));
 const contour=dynamic;
 for(let i=0;i<n;i++){
  const power=(l[i]**2+r[i]**2)/2;fast+=attack*(power-fast);slow+=release*(power-slow);
  const extra=contour&&i>=7680?.055*Math.max(0,Math.min(1,(Math.sqrt(fast/Math.max(.000081,slow))-1.45)/1.8)):0;
  master[0][i]=l[i]*(1+extra);master[1][i]=r[i]*(1+extra);
 }
 const masterShapedPeak=contour?measure(master):sourcePeak;
 const masterFit=fit(master,master,masterShapedPeak,masterWanted,dynamic?4.8:0);
 const masterLevel=previewLoudness(...master),masterPeak=masterFit.peak;
 progress(.25);
 const shaped=program?renderSom2030(src,{intensity:level,stageImpact:true,progress:f=>progress(.25+.27*f)}):
  {channels:master,info:{lowGain:0,width:0,harshPeakReduction:0,dictionGain:0}};
 const post=shaped.info,out=pair(n),shapedLevel=post.outputLevel??masterLevel;
 const targetLift=[2.5,3.0,3.6,4.0,4.4][level-1];
 const target=Math.max(sourceLevel,Math.min(-7.0,sourceLevel+targetLift));
 let desired=program?amp(target-shapedLevel):1;
 let shapedPeak=amp(post.truePeakDbtp??masterPeak),subLevel=post.subPeakDbFS;
 if(program){
  let changed=false;
  for(let pass=0;pass<2;pass++){
   const subBeforeFit=makeSubHeadroom(shaped.channels,desired,subLevel);
   if(subBeforeFit===null)break;
   changed=true;subLevel=db(subBeforeFit);
   desired=amp(target-previewLoudness(...shaped.channels));
  }
  if(changed)shapedPeak=measure(shaped.channels);
 }
 // Measure the actual bass after stereo-linked limiting, rather than assuming
 // the gain envelope never alters the narrow-band reading.
 const impactFit=fit(shaped.channels,out,shapedPeak,desired,dynamic?7.3+.35*(level-1):0);
 let impactSub=Number.isFinite(subLevel)?db(bandPeak(...out)):subLevel;
 if(impactSub>-5.15){
  const correction=-5.15-impactSub,gain=amp(correction);
  setGain(out,gain,out);impactFit.applied*=gain;impactFit.peak+=correction;impactSub+=correction;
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
  loudnessLimited:program&&outputLevel<sourceLevel+(profile==='master'?.6:1.2)
 });
 const result={
  master:{channels:master,info:info('master',masterLevel,masterPeak,{gainDb:db(masterFit.applied),maxTransientReductionDb:masterFit.reduction}),tonalIssues:masterIssues,waveform:waveEnvelope(master)},
  impact:{channels:out,info:info('som2030',impactLevel,impactFit.peak,{
   ...post,gainDb:(post.gainDb??db(masterFit.applied))+db(impactFit.applied),maxTransientReductionDb:impactFit.reduction,
   subPeakDbFS:impactSub
  }),tonalIssues:issues,waveform:waveEnvelope(out)}
 };
 progress(1);return result;
}
