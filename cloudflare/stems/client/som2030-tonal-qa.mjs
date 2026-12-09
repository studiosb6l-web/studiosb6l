// Relative guard for sustained tonal imbalance (not a general noise classifier).
// No musical frequency is blacklisted, and no note is removed by the guard.
const N=32768, RATE=48000, HZ=RATE/N;
const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
const br=new Uint16Array(N),sin=new Float32Array(N>>1),cos=new Float32Array(N>>1);
for(let i=1,j=0;i<N;i++){let b=N>>1;while(j&b){j^=b;b>>=1;}j^=b;br[i]=j;}
for(let k=0;k<N/2;k++){const a=2*Math.PI*k/N;sin[k]=Math.sin(a);cos[k]=Math.cos(a);}
const dB=x=>10*Math.log10(Math.max(1e-20,x));
function powers(chan,offset,real,imag,p){
 for(let j=0;j<N;j++){real[br[j]]= (chan[offset+j]||0)*win[j];imag[j]=0;}
 for(let size=2;size<=N;size*=2){
  const half=size/2, step=N/size;
  for(let low=0;low<N;low+=size){
   for(let j=0,k=0;j<half;j++,k+=step){
    const l=low+j,r=l+half, x=real[r]*cos[k]+imag[r]*sin[k],y=imag[r]*cos[k]-real[r]*sin[k];
    real[r]=real[l]-x;imag[r]=imag[l]-y;real[l]+=x;imag[l]+=y;
   }
  }
 }
 for(let k=0;k<p.length;k++)p[k]=(real[k]**2+imag[k]**2)*16/(N*N);
}
const prominence=(p,k)=>{
 let bg=0;for(let j=4;j<=10;j++)bg+=p[k-j]+p[k+j];
 return dB(p[k])-dB(bg/14);
};
export function tonalIssues(source,result){
 const [a,b=a]=source,[l,r=l]=result;
 if(a.length!==l.length||l.length!==r.length||a.length<3*RATE)return [];
 const step=RATE, count=Math.floor((a.length-N)/step)+1;
 const bins=Math.floor(4200/HZ)+12,min=Math.ceil(37/HZ),max=bins-12;
 const p=Array.from({length:4},()=>new Float64Array(bins)),re=new Float64Array(N),im=new Float64Array(N);
 const consecutive=[new Uint16Array(bins),new Uint16Array(bins)], total=[new Uint16Array(bins),new Uint16Array(bins)], longest=[new Uint16Array(bins),new Uint16Array(bins)];
 const opening=[new Float32Array(bins).fill(-1),new Float32Array(bins).fill(-1)];
 for(let block=0;block<count;block++){
  const t=block*step;powers(a,t,re,im,p[0]);powers(b,t,re,im,p[1]);powers(l,t,re,im,p[2]);powers(r,t,re,im,p[3]);
  for(let ch=0;ch<2;ch++){
   const ref=p[ch],refOther=p[1-ch],post=p[ch+2],other=p[3-ch];
   for(let k=min;k<max;k++){
    const j=k;
    let found=false;
    if(post[j]>=post[j-1]&&post[j]>=post[j+1]&&dB(post[j])>=-48){
     const pr=prominence(post,j);
     if(pr>=13){
      const lat=dB(post[j])-dB(other[j]),oldLat=dB(ref[j])-dB(refOther[j]);
      found=(lat>=8&&lat-oldLat>=4.5)||(pr-prominence(ref,j)>=9);
     }
    }
    const n=found?consecutive[ch][k]+1:0;consecutive[ch][k]=n;
    if(found){total[ch][k]++;if(n===Math.min(5,count)&&opening[ch][k]<0)opening[ch][k]=block-n+1;}
    if(n>longest[ch][k])longest[ch][k]=n;
   }
  }
 }
 const issues=[];
 for(let ch=0;ch<2;ch++)for(let k=min;k<max;k++){
  if(longest[ch][k]<Math.min(5,count)||total[ch][k]<Math.ceil(count*.20))continue;
  const frequencyHz=Math.round(k*HZ);
  if(issues.some(i=>i.channel===ch&&Math.abs(i.frequencyHz-frequencyHz)<5))continue;
  issues.push({channel:ch,frequencyHz,fromSeconds:opening[ch][k],runSeconds:longest[ch][k],observations:total[ch][k]});
 }
 return issues.sort((a,b)=>b.observations-a.observations).slice(0,4);
}
