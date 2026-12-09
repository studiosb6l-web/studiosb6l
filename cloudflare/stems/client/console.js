(() => {
  'use strict';
  const afterColor='#53dbc7',beforeColor='#dab480',confidenceColor='#b9a2ff';
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const db=v=>20*Math.log10(Math.max(v,1e-8));
  let cachedSession, cachedActions, cachedSeries, cachedSpectrum, previousInterval, zoom=1;
  const timeZoom=(step)=>{
    const scroll=$('timelineScroll'),look=(scroll.scrollLeft+scroll.clientWidth/2)/Math.max(1,scroll.scrollWidth);
    zoom=clamp(zoom*step,1,16);document.documentElement.style.setProperty('--time-width',(100*zoom)+'%');
    $('timeAmount').textContent=zoom+'×';$('timeSmaller').disabled=zoom===1;$('timeLarger').disabled=zoom===16;
    scroll.scrollLeft=Math.round(look*scroll.scrollWidth-scroll.clientWidth/2);
  };
  $('timeSmaller').onclick=()=>timeZoom(.5);
  $('timeLarger').onclick=()=>timeZoom(2);
  const height=(id,output,prop)=>{
    const range=$(id);range.oninput=()=>{
      document.documentElement.style.setProperty(prop,range.value+'px');
      $(output).textContent=range.value+' px';
      if(id==='graphSize')window.drawWorkbench();
    };range.oninput();
  };

  function muteFactor(edits, i, rate) {
    let scale=1;
    for(const f of edits) {
      if(i<f.a||i>=f.b)continue;
      if(f.cut)return 0;
      const fade=Math.max(1,Math.min(Math.round(rate*.007),Math.floor((f.b-f.a)/4)));
      scale*=Math.max(0,1-Math.min(i-f.a,f.b-i-1)/fade);
    }
    return scale;
  }
  function prepare(session) {
    const edits=session.tracks.map(r=>r.flags.filter(q=>q.action==='cortar'||q.action==='silenciar').map(q=>({a:Math.round(q.start*r.rate),b:Math.round(q.end*r.rate),cut:q.action==='cortar'})));
    return {
      n:session.tracks[0].data.length,
      rate:session.tracks[0].rate,
      gain:session.gain,
      original:session.tracks[0],
      list:currentTracks(session).map((r,j)=>({left:channel(r,0), right:channel(r,1), leftGain:level(r,0),rightGain:level(r,1),edits:edits[j]}))
    };
  }
  function mixed(s,i,out=[0,0]) {
    let l=0,r=0;
    for(const a of s.list) {
      const fac=muteFactor(a.edits,i,s.rate);
      l+=a.left[i]*a.leftGain*fac;
      r+=a.right[i]*a.rightGain*fac;
    }
    out[0]=l*s.gain;out[1]=r*s.gain;return out;
  }
  function series(s) {
    const rows=Math.min(244,Math.max(16,Math.ceil(s.n/s.rate*3)));
    const tracks={levels:[[],[]],crest:[[],[]]};
    const left=channel(s.original,0),right=channel(s.original,1),block=Math.ceil(s.n/rows);
    const mixLeft=new Float64Array(block),mixRight=new Float64Array(block);
    for(let b=0;b<rows;b++) {
      const a=Math.floor(b*s.n/rows), z=Math.floor((b+1)*s.n/rows),length=z-a;
      let beforeSum=0,afterSum=0,beforePeak=0,afterPeak=0,samples=length*2;
      if(!length){for(const p of tracks.levels)p.push(db(0));for(const p of tracks.crest)p.push(0);continue;}
      // Use all samples. Scratch memory is bounded by the current graph bin;
      // typed mix buffers avoid allocating one stereo array for every frame.
      mixLeft.fill(0,0,length);mixRight.fill(0,0,length);
      for(const row of s.list){
        const {left,right,leftGain,rightGain,edits}=row;
        const here=edits.filter(f=>f.a<z&&f.b>a);
        if(here.length){
          for(let j=0;j<length;j++){
            const i=a+j,g=muteFactor(here,i,s.rate);
            mixLeft[j]+=left[i]*leftGain*g;mixRight[j]+=right[i]*rightGain*g;
          }
        }else for(let j=0;j<length;j++){
          mixLeft[j]+=left[a+j]*leftGain;mixRight[j]+=right[a+j]*rightGain;
        }
      }
      for(let j=0;j<length;j++){
        const l=left[a+j],r=right[a+j],u=mixLeft[j]*s.gain,v=mixRight[j]*s.gain;
        beforeSum+=l*l+r*r;afterSum+=u*u+v*v;
        beforePeak=Math.max(beforePeak,Math.abs(l),Math.abs(r));afterPeak=Math.max(afterPeak,Math.abs(u),Math.abs(v));
      }
      const p=Math.sqrt(beforeSum/samples),q=Math.sqrt(afterSum/samples);
      tracks.levels[0].push(db(p)); tracks.levels[1].push(db(q));
      tracks.crest[0].push(p<1e-7?0:db(beforePeak/p)); tracks.crest[1].push(q<1e-7?0:db(afterPeak/q));
    }
    return tracks;
  }
  function fftPower(re) {
    const n=re.length,im=new Float64Array(n);
    for(let i=1,j=0;i<n;i++){
      let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;
      if(i<j)[re[i],re[j]]=[re[j],re[i]];
    }
    for(let len=2;len<=n;len*=2){
      const theta=-2*Math.PI/len;
      for(let j=0;j<len/2;j++){
        const c=Math.cos(theta*j), s=Math.sin(theta*j);
        for(let i=j;i<n;i+=len){
          const k=i+len/2,x=re[k]*c-im[k]*s,y=re[k]*s+im[k]*c;
          re[k]=re[i]-x;im[k]=im[i]-y;re[i]+=x;im[i]+=y;
        }
      }
    }
    return Array.from({length:n/2},(_,i)=>(re[i]*re[i]+im[i]*im[i])/(n*n));
  }
  function spectral(s,from,to) {
    const N=4096,bins=61,first=50,last=20000,step=Math.log(last/first)/(bins-1);
    const pow=[new Float64Array(bins),new Float64Array(bins)],left=channel(s.original,0),right=channel(s.original,1),pair=[0,0];
    const offset=Math.max(0,Math.round(from*s.rate)),stop=Math.min(s.n,Math.round(to*s.rate));
    if(stop<=offset)return pow.map(a=>[...a].map(()=>-120));
    for(let w=0;w<3;w++) {
      const middle=(from+(to-from)*(w+1)/4)*s.rate;
      const ch=Array.from({length:4},()=>new Float64Array(N));
      for(let i=0;i<N;i++) {
        const q=Math.floor(middle-N*.5+i);if(q<offset||q>=stop)continue;
        const h=.5-.5*Math.cos(2*Math.PI*i/(N-1)),[u,v]=mixed(s,q,pair);
        ch[0][i]=left[q]*h;ch[1][i]=right[q]*h;ch[2][i]=u*h;ch[3][i]=v*h;
      }
      ch.forEach((a,i)=>fftPower(a).forEach((value,k)=>{
        const hz=k*s.rate/N;if(hz<first||hz>last)return;
        // Sum all FFT bins falling inside each log band, not isolated points.
        // 2 = one-sided power, 8/3 = Hann power normalization; average
        // both stereo channels and the three analysis windows independently.
        const bin=Math.max(0,Math.min(bins-1,Math.round(Math.log(hz/first)/step)));
        pow[Math.floor(i/2)][bin]+=value*(16/3)/6;
      }));
    }
    return pow.map(a=>Array.from(a,power=>10*Math.log10(Math.max(1e-12,power))));
  }
  const graphIds=['rms','dynamics','spectrum','conf'];
  const graphData=new Map(),titles=new Map();
  let activeGraph=null,graphOpener=null;
  const graphDialog=document.createElement('dialog'),graphHeading=document.createElement('h2'),graphClose=document.createElement('button');
  const graphCanvas=document.createElement('canvas'),graphLegend=document.createElement('div'),graphHead=document.createElement('div');
  const tGraph=s=>globalThis.stemT?.(s)??s;
  graphDialog.id='graphDetail';graphDialog.className='graph-detail';graphDialog.setAttribute('aria-labelledby','graphDetailTitle');
  graphHeading.id='graphDetailTitle';graphHead.className='graph-detail-head';graphLegend.className='graph-detail-legend';
  graphCanvas.id='graphDetailCanvas';graphCanvas.setAttribute('role','img');
  graphClose.type='button';graphClose.textContent=tGraph('Fechar');graphClose.onclick=()=>graphDialog.close();
  graphHead.append(graphHeading,graphClose);graphDialog.append(graphHead,graphCanvas,graphLegend);document.body.append(graphDialog);
  function paint(node, plots, min, max, selection, wide=false, id=''){
    const ratio=Math.max(1,Math.min(3,window.devicePixelRatio||1));
    const w=Math.max(wide?1:190,node.clientWidth),h=Math.max(wide?1:52,node.clientHeight);
    node.width=Math.round(w*ratio);node.height=Math.round(h*ratio);
    const c=node.getContext('2d');c.scale(ratio,ratio);
    const a=wide?42:26,b=w-(wide?14:4),y0=wide?14:8,y1=h-(wide?28:9),py=z=>y1-(y1-y0)*(clamp(z,min,max)-min)/(max-min);
    c.font=(wide?'13':'9')+'px system-ui';c.fillStyle='#abb9d2';c.strokeStyle='#253149';c.lineWidth=1;
    const divisions=wide?5:3;
    for(let k=0;k<=divisions;k++){
      const v=max-(max-min)*k/divisions,y=py(v);c.beginPath();c.moveTo(a,y);c.lineTo(b,y);c.stroke();c.fillText(String(Math.round(v)),1,y+3);
    }
    if(selection) {
      c.fillStyle='#ed5f6c42';c.fillRect(a+selection[0]*(b-a),y0,Math.max(2,(selection[1]-selection[0])*(b-a)),y1-y0);
    }
    for(const [values,color] of plots){
      if(!values.length)continue;
      c.beginPath();c.strokeStyle=color;c.lineWidth=wide?2:1.6;
      values.forEach((z,i)=>{const X=a+i/(Math.max(1,values.length-1))*(b-a),Y=py(z);i?c.lineTo(X,Y):c.moveTo(X,Y);});
      c.stroke();
    }
    if(wide&&id==='spectrum'){
      c.fillStyle='#abb9d2';c.textAlign='center';
      for(const f of [50,200,1000,5000,20000]){c.textAlign=f===50?'left':f===20000?'right':'center';c.fillText(f>=1000?(f/1000)+' kHz':f+' Hz',a+Math.log(f/50)/Math.log(400)*(b-a),h-7);}
    }
  }
  function chart(id,plots,min,max,selection){
    const args=[plots,min,max,selection];
    const node=$(id);if(!node)return;
    graphData.set(id,args);paint(node,...args,false,id);
    if(activeGraph===id&&graphDialog.open)paint(graphCanvas,...args,true,id);
  }
  for(const id of graphIds){
    const canvas=$(id),card=canvas.closest('.chart'),title=card.querySelector('small'),head=document.createElement('div'),button=document.createElement('button');
    titles.set(id,title);head.className='chart-heading';button.type='button';button.className='chart-expand';button.dataset.chart=id;
    button.textContent='⤢';button.setAttribute('aria-haspopup','dialog');
    const label=()=>tGraph('Ampliar gráfico')+': '+tGraph(title.textContent.trim());
    button.setAttribute('aria-label',label());button.title=label();title.before(head);head.append(title,button);
    button.onclick=()=>{
      if(graphDialog.open)return;
      activeGraph=id;graphOpener=button;graphHeading.textContent=tGraph(titles.get(id).textContent.trim());
      graphCanvas.setAttribute('aria-label',canvas.getAttribute('aria-label')||graphHeading.textContent);
      const key=card.querySelector('.key');graphLegend.replaceChildren(...(key?[key.cloneNode(true)]:[]));
      graphDialog.showModal();
      const args=graphData.get(id);if(args)paint(graphCanvas,...args,true,id);
      graphClose.focus();
    };
  }
  graphDialog.addEventListener('close',()=>{activeGraph=null;const button=graphOpener;graphOpener=null;button?.focus();});
  window.drawWorkbench=()=>{
    const shown=result||guidePreview;
    if(!shown){
      cachedSession=cachedActions=cachedSeries=cachedSpectrum=previousInterval=null;
      chart('rms',[],-60,0);chart('dynamics',[],0,30);chart('spectrum',[],-90,0);chart('conf',[],0,100);
      $('graphNote').textContent='Carrega um ficheiro para visualizar os dados.';return;
    }
    if(cachedSession!==shown||cachedActions!==history.length+'|'+future.length||drawWorkbench.force){
      cachedSession=shown;cachedActions=history.length+'|'+future.length;cachedSeries=series(prepare(shown));previousInterval=null;drawWorkbench.force=false;
    }
    const s=prepare(shown),dur=s.n/s.rate, start=choice?choice.q.start:0,to=choice?choice.q.end:Math.min(12,dur);
    const highlight=choice?[start/dur,to/dur]:null;
    const pair=items=>result?[[items[0],beforeColor],[items[1],afterColor]]:[[items[0],beforeColor]];
    chart('rms',pair(cachedSeries.levels),-60,0,highlight);
    chart('dynamics',pair(cachedSeries.crest),0,30,highlight);
    const interval=start+'|'+to;
    if(interval!==previousInterval){cachedSpectrum=spectral(s,start,to);previousInterval=interval;}
    chart('spectrum',pair(cachedSpectrum),-90,0);
    chart('conf',[[shown.graphAnalysis.pitch.map(v=>v?.confidence*100||0),confidenceColor]],0,100,highlight);
    if(!result){$('graphNote').textContent='Pré-análise do original: primeiros '+dur.toFixed(1)+' s. Processa para ver a faixa inteira e os efeitos dos ajustes.';return;}
    $('graphNote').textContent='RMS estéreo em dBFS e fator de crista em dB. Espectro estimado em três janelas de '+start.toFixed(2)+' a '+to.toFixed(2)+' s. A confiança da nota é uma estimativa, não uma medição de afinação. Vermelho indica risco, não erro confirmado.';
  };
  height('laneSize','laneAmount','--lane-size');
  height('graphSize','graphAmount','--chart-height');
  let resize;
  window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(!$('review').hidden)drawWorkbench();},150);});
})();
