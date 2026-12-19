const ANALYSIS_RATE=4000;
const freq=m=>440*2**((m-69)/12);
const rms=x=>Math.sqrt(x.reduce((s,n)=>s+n*n,0)/Math.max(x.length,1));
function band(x,f){const k=2*Math.cos(2*Math.PI*f/ANALYSIS_RATE);let a=0,b=0;for(let i=0;i<x.length;i++){const c=x[i]+k*a-b;b=a;a=c;}return Math.sqrt(Math.max(0,a*a+b*b-k*a*b))/x.length;}
function identify(x,start){
 const w=x.subarray(start,start+1120);if(w.length<1120)return null;
 const n=Float32Array.from(w,(v,i)=>v*(.5-.5*Math.cos(2*Math.PI*i/(w.length-1))));
 const chroma=new Float32Array(12), fundamentals=[];
 for(let i=45;i<=78;i++)fundamentals.push(band(n,freq(i)));
 for(let i=0;i<fundamentals.length;i++){
  const q=Math.max(0,fundamentals[i]-.24*(fundamentals[i-19]??0)-.12*(fundamentals[i-28]??0));
  chroma[(i+45)%12]=Math.max(chroma[(i+45)%12],q);
 }
 const top=Math.max(...chroma),total=chroma.reduce((a,b)=>a+b,0);
 if(top<Math.max(.001,rms(w)*.055))return null;
 const chords=[];
 for(let root=0;root<12;root++)for(const third of [3,4]){
  const notes=[chroma[root],chroma[(root+third)%12],chroma[(root+7)%12]];
  if(Math.min(...notes)<top*.18)continue;
  const sum=notes.reduce((a,b)=>a+b,0);
  if(sum/total<.49)continue;
  chords.push({root,third,score:sum+.3*Math.min(...notes)});
 }
 chords.sort((a,b)=>b.score-a.score);
 return chords[0]&&(!chords[1]||chords[0].score>1.085*chords[1].score)?chords[0]:null;
}
function beatAt(onsets,k){
 const nearby=onsets.slice(Math.max(0,k-8),k+9),at=onsets[k];
 if(nearby.length<5)return null;
 let best=null;
 for(let i=1;i<nearby.length;i++)for(const split of [1,2]){
  const period=(nearby[i]-nearby[i-1])/split;if(period<16||period>61)continue;
  let before=0,after=0,err=0,n=0;const hit=new Set();
  for(const t of nearby){const d=t-at,beat=Math.round(d/period);if(!beat||Math.abs(beat)>7||hit.has(beat))continue;
   const e=Math.abs(d-beat*period);if(e>Math.min(3.2,period*.13))continue;
   hit.add(beat);err+=e;n++;if(beat<0)before++;else after++;
  }
  if(before<2||after<2||n/(nearby.length-1)<.47)continue;
  const score=n-err/(n+1)*.25+period*.002;
  if(!best||score>best.score)best={score,period};
 }
 return best&&3000/best.period;
}
export function findEvents(x){
 const hop=80,steps=Math.floor(x.length/hop),power=new Float32Array(steps),hi=new Float32Array(steps),onsets=[];
 for(let j=0;j<steps;j++){let e=0,d=0,k=j*hop;for(let i=k;i<k+hop;i++){e+=x[i]*x[i];if(i>0)d+=(x[i]-x[i-1])**2;}power[j]=Math.sqrt(e/hop);hi[j]=Math.sqrt(d/hop);}
 let last=-20;
 for(let j=12;j<steps-30;j++){
  const mean=(power[j-1]+power[j-2]+power[j-3]+power[j-4])/4;
  const trans=(hi[j]+hi[j+1])/(hi[j-1]+hi[j-2]+.003);
  if(j-last>=9&&power[j]>.018&&(power[j]>mean*1.35||trans>1.68)){onsets.push(j);last=j;}
 }
 const events=[];last=-250;
 for(let k=0;k<onsets.length;k++){
  const j=onsets[k];if(j-last<90)continue;const bpm=beatAt(onsets,k);if(!bpm)continue;
  const a=identify(x,(j+2)*hop),b=identify(x,(j+8)*hop);
  if(!a||!b||a.root!==b.root||a.third!==b.third)continue;
  events.push({at:j/50+.018,pc:a.root,level:Math.max(power[j],power[j+3]),bpm,chord:a.third===4?'major':'minor'});last=j;
 }
 return events;
}
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope){
 self.onmessage=({data})=>{try{self.postMessage({events:findEvents(new Float32Array(data.pcm))});}catch{self.postMessage({error:true});}};
}
