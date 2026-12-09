// K weighting for an ungated 400ms momentary loudness reading of the recorded mix.
export function kWeighting(sampleRate) {
 const shelfK=Math.tan(Math.PI*1681.974450955533/sampleRate);
 const shelfQ=.7071752369554196,vh=10**(3.999843853973347/20),vb=vh**.4996667741545416;
 const k2=shelfK*shelfK,d=1+shelfK/shelfQ+k2;
 const shelf=[
  [(vh+vb*shelfK/shelfQ+k2)/d,2*(k2-vh)/d,(vh-vb*shelfK/shelfQ+k2)/d],
  [1,2*(k2-1)/d,(1-shelfK/shelfQ+k2)/d]
 ];
 const rlbK=Math.tan(Math.PI*38.13547087602444/sampleRate),rlbQ=.5003270373238773;
 const h2=rlbK*rlbK,g=1+rlbK/rlbQ+h2;
 return [shelf,[[1,-2,1],[1,2*(h2-1)/g,(1-rlbK/rlbQ+h2)/g]]];
}
export function momentaryLufs(channels,windowSamples) {
 if(!Number.isInteger(windowSamples)||windowSamples<1||channels.some(buf=>buf.length<windowSamples))return null;
 let energy=0;
 for(const buf of channels)for(let i=buf.length-windowSamples;i<buf.length;i++)energy+=buf[i]*buf[i];
 return Math.max(-120,-.691+10*Math.log10(energy/windowSamples));
}

 // Build non-overlapping bands; dense low-end bins get one FFT bin each.
 // Every non-DC bin is represented even where consecutive log edges round together.
export function spectrumBands(binCount,count=48) {
 const n=Math.max(0,Math.min(count,binCount-1)),bands=[];
 let lo=1;
 for(let i=1;i<=n;i++){
  const hi=Math.max(lo+1,Math.min(binCount-(n-i),Math.round(binCount**(i/n))));
  bands.push([lo,hi]);lo=hi;
 }
 return bands;
}
export function stereoSpectrumMax(bands,left,right,out) {
 for(const [i,[lo,hi]] of bands.entries()){
  let peak=0;
  for(let bin=lo;bin<hi;bin++)peak=Math.max(peak,left[bin],right[bin]);
  out[i]=peak;
 }
 return out;
}
