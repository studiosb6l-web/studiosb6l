/*
 * Conservative spectrum-guided correction; no genre detection or loudness target.
 * Peaking biquads based on R. Bristow-Johnson, W3C Audio EQ Cookbook.
 */
(() => {
 'use strict';
 const groups={
  neutral:[7.0,4.0,1.8,-7.2,0.75],rock:[6.5,4.2,2.4,-7.0,0.55],
  blues:[7.7,4.9,2.6,-8.6,0.5],latin:[6.4,4.3,1.8,-6.5,0.85],
  rhythmic:[6.9,6.4,2.2,-7.1,0.65],organic:[8.0,4.8,2.2,-8.5,0.5],
  soundtrack:[8.3,5.8,1.4,-9.5,0.5],voices:[6.6,4.0,1.4,-7.4,0.6],
  jazz:[8.0,5.0,2.5,-8.7,0.55]
 };
 const styles=[
  ['none','Não sei / sem preferência','neutral'],['rock','Rock','rock'],['indie','Indie / alternativo','rock'],['metal','Metal','rock'],['blues','Blues','blues'],
  ['bachata','Bachata','latin'],['salsa','Salsa','latin'],['merengue','Merengue','latin'],['samba','Samba / bossa nova','latin'],['afro','Afrobeat / música africana','rhythmic'],
  ['reggae','Reggae / dub','rhythmic'],['pop','Pop','latin'],['soul','Soul / R&B','voices'],['hiphop','Hip-hop / rap','rhythmic'],['electronic','Eletrónica / dance','rhythmic'],
  ['jazz','Jazz','jazz'],['acoustic','Acústica / folk','organic'],['fado','Fado','organic'],['country','Country','organic'],
  ['classical','Clássica / orquestral','soundtrack'],['cinema','Cinema / banda sonora','soundtrack'],['opera','Ópera','voices'],['choral','Coral / sacra','voices'],['ambient','Ambiente / experimental','soundtrack']
 ];
 const hzBands=[[24,75],[75,150],[150,380],[380,1000],[1000,2400],[2400,5200],[5200,11000]];
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const db=r=>10*Math.log10(Math.max(1e-14,r));
 function spectrum(re, im) {
  const N=re.length;
  for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const t=re[i];re[i]=re[j];re[j]=t;}}
  for(let len=2;len<=N;len*=2){const a=-2*Math.PI/len;for(let j=0;j<len/2;j++){
    const c=Math.cos(a*j),s=Math.sin(a*j);
    for(let i=j;i<N;i+=len){const k=i+len/2,x=re[k]*c-im[k]*s,y=re[k]*s+im[k]*c;re[k]=re[i]-x;im[k]=im[i]-y;re[i]+=x;im[i]+=y;}
  }}
 }
 function analyze(tracks, chan, gain, style){
  const n=tracks[0].data.length,rate=tracks[0].rate,N=4096,energy=new Float64Array(N/2+1);
  const win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
  const signal=[0,1].map(ch=>tracks.map(r=>[chan(r,ch),gain(r,ch)]));
  let seen=0,total=0;
  for(let j=0;j<20;j++){
    const a=Math.floor((j+.5)/20*Math.max(0,n-N));
    for(let ch=0;ch<2;ch++){
      const re=new Float64Array(N),im=new Float64Array(N);
      let rms=0;for(let i=0;i<N;i++){let x=0;for(const [d,g] of signal[ch])x+=(d[a+i]||0)*g;rms+=x*x;re[i]=x*win[i];}
      if(rms/N<1e-6)continue;
      total+=rms/N;seen++;spectrum(re,im);for(let i=0;i<energy.length;i++)energy[i]+=re[i]*re[i]+im[i]*im[i];
    }
  }
  if(!seen||total/seen<1e-5)return [];
  const bands=hzBands.map(([l,h])=>{let s=0,n=0;for(let i=Math.ceil(l*N/rate),e=Math.min(energy.length,Math.floor(h*N/rate));i<e;i++){n++;s+=energy[i];}return db(s/Math.max(1,n));});
  const [sub,bass,body,mid,upper,pres,air]=bands;
  const [bodyTol,subTol,presTol,presFloor,boostMax]=groups[styles.find(x=>x[0]===style)?.[2]||'neutral'];
  const list=[];
  function bell(title,hz,q,value,max){
   let g=Math.round(clamp(value,-max,max)*10)/10;
   if(Math.abs(g)>=.25)list.push({title,hz,q,gain:g});
  }
  if(sub-bass>subTol)bell('Excesso de graves',63,.8,-(sub-bass-subTol)*.30,1.6);
  if(body-mid>bodyTol)bell('Peso nos médios-graves',255,1.05,-(body-mid-bodyTol)*.38,2.0);
  if(pres-upper>presTol)bell('Presença agressiva',3650,1.05,-(pres-upper-presTol)*.42,1.8);
  else if(pres-upper<presFloor&&pres-upper>-17&&air-pres>-22)
   bell('Presença discreta',3350,.85,(presFloor-pres+upper)*.24,boostMax);
  return list;
 }
 function coefficients({hz,q,gain},rate){
  const A=10**(gain/40),w=2*Math.PI*hz/rate,alpha=Math.sin(w)/(2*q),c=-2*Math.cos(w),a0=1+alpha/A;
  return [(1+alpha*A)/a0,c/a0,(1-alpha*A)/a0,c/a0,(1-alpha/A)/a0];
 }
 function filter(src, filters, rate){
  if(!filters.length)return src;
  let out=src.slice();
  for(const band of filters){
   const [b0,b1,b2,a1,a2]=coefficients(band,rate);
   let z1=0,z2=0;
   for(let i=0;i<out.length;i++){
    const x=out[i],y=b0*x+z1;z1=b1*x-a1*y+z2;z2=b2*x-a2*y;out[i]=y;
   }
  }
  return out;
 }
 function materialize(tracks,bands){
  if(!bands.length)return tracks;
  return tracks.map(r=>({...r,data:filter(r.data,bands,r.rate),right:r.right?filter(r.right,bands,r.rate):undefined}));
 }
 globalThis.B6LAutoEQ={styles,analyze,filter,materialize};
})();
