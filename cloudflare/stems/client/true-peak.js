(function(root){
 'use strict';
 // 4× fractional-delay reconstruction, 48 taps per phase, Hann window.
 // Original samples are included; zero extension matches the exported file boundaries.
 const radius=24;
 const phases=Array.from({length:3},(_,p)=>{
  const fraction=(p+1)/4,taps=new Float64Array(2*radius);
  let total=0;
  for(let k=0;k<taps.length;k++){
   const x=k-radius+1-fraction;
   taps[k]=Math.sin(Math.PI*x)/(Math.PI*x)*(.5+.5*Math.cos(Math.PI*x/radius));
   total+=taps[k];
  }
  for(let k=0;k<taps.length;k++)taps[k]/=total;
  return taps;
 });
 function measure(channels,blocks){
  if(!Array.isArray(channels)||channels.length<1)throw new TypeError('Expected PCM channels');
  const length=channels[0]?.length;
  if(!Number.isSafeInteger(length)||length<1)throw new TypeError('Expected non-empty PCM channels');
  const size=blocks?.size??0, perBlock=blocks?.peaks;
  if(blocks&&(!Number.isSafeInteger(size)||size<=0||!(perBlock instanceof Float32Array)||perBlock.length!==Math.ceil(length/size)))
   throw new TypeError('Invalid peak groups');
  if(perBlock)perBlock.fill(0);
  let peak=0;
  const [a,b,c]=phases;
  const taps=a.length;
  for(const channel of channels){
   if(!channel||channel.length!==length)throw new TypeError('PCM channel lengths must match');
   for(let i=0;i<length;i++){
    const sample=channel[i];
    if(!Number.isFinite(sample))throw new TypeError('PCM must contain only finite numbers');
    const x=Math.abs(sample);if(x>peak)peak=x;
    if(perBlock){const pos=Math.floor(i/size);if(x>perBlock[pos])perBlock[pos]=x;}
   }
   for(let i=-1;i<length;i++){
    const offset=i-radius+1;
    const start=Math.max(0,-offset),end=Math.min(taps,length-offset);
    let s0=0,s1=0,s2=0;
    for(let k=start;k<end;k++){
      const sample=channel[offset+k];
      s0+=a[k]*sample;s1+=b[k]*sample;s2+=c[k]*sample;
    }
    const p=Math.max(Math.abs(s0),Math.abs(s1),Math.abs(s2));
    if(p>peak)peak=p;
    if(perBlock){const pos=Math.floor(Math.max(0,i)/size);if(p>perBlock[pos])perBlock[pos]=p;}
   }
  }
  if(!Number.isFinite(peak))throw new TypeError('PCM amplitude not representable');
  return peak;
 }
 function gainFor(peak,targetDb=-2,marginDb=.10){
  if(!Number.isFinite(peak)||peak<0||!Number.isFinite(targetDb)||targetDb>0||!Number.isFinite(marginDb)||marginDb<0)
    throw new TypeError('Invalid peak or ceiling');
  return peak===0?1:Math.min(1,10**((targetDb-marginDb)/20)/peak);
 }
 root.B6LTruePeakExport=Object.freeze({measure,gainFor});
})(globalThis);
