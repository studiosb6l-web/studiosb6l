(() => {
'use strict';
const pane=document.querySelector('[data-rx-studio]');
const root=document.getElementById('work-analysis');
if(!pane||!root)return;
const peakCard=root.querySelector?.('[data-rx-moved-peak]');
const scopes=peakCard?[peakCard,pane]:[pane];
// The lower studio grid also contains the separate RMS canvas after reordering.
const cards=scopes.flatMap(scope=>[...scope.querySelectorAll('canvas')]).filter(card=>card.id!=='level');
const output=scopes.flatMap(scope=>[...scope.querySelectorAll('output')]);
const error=pane.querySelector('[data-studio-status]');
if(cards.length!==3||output.length!==3||!error)return;
const meter=globalThis.B6LTruePeak;
if(!meter)return;
const gold='#f3cc83',cyan='#75d4df',grid='#364a60',green='#62dca0',amber='#ffce62';
const localized=globalThis.B6LRxStudioLanguage?.apply(pane,peakCard);
const {text,channels,locale}=localized??{channels:['E','D'],locale:'pt-PT',text:{
 over:'Acima da escala',
 current:'Atual',
 maximum:'Máx. até aqui',
 collecting:'A reunir os primeiros 3 s',
 noReading:'Sem leitura neste ponto',
 noCorrelation:'Sem correlação mensurável',
 correlation:'Correlação',
 mono:'Atenção em mono',
 linked:'Medições do WAV original ligadas ao leitor. Os gráficos acompanham a posição da música.',
 ready:'Medições prontas. Carrega em reproduzir no leitor para os gráficos acompanharem a música.',
 failed:'As medições de estúdio não carregaram. Podes ouvir a obra e usar os gráficos anteriores.'
}};
const fmt=(n,d=1)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let time=0,paint=0,lastBucket=-1;
function canvas(index,draw){
 const el=cards[index],box=el.getBoundingClientRect();
 const w=box.width,h=box.height;if(w<1||h<1)return;
 const scale=Math.min(2,window.devicePixelRatio||1);
 const ww=Math.round(w*scale),hh=Math.round(h*scale);
 if(el.width!==ww||el.height!==hh){el.width=ww;el.height=hh;}
 const c=el.getContext('2d');if(!c)return;
 c.setTransform(scale,0,0,scale,0,0);
 c.fillStyle='#0c1521';c.fillRect(0,0,w,h);
 c.font='11px system-ui';c.textBaseline='middle';
 draw(c,w,h);
}
function segment(c,x,y,u,v,col){c.strokeStyle=col;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();}
function load(raw){
 const legacy=raw.version===1;
 const stride=legacy?7:9;
 const frames=Math.ceil(raw.duration*5-0.00001);
 if((!legacy&&raw.version!==2)||raw.fps!==5||!Number.isFinite(raw.duration)||raw.duration<3||raw.duration>3600||typeof raw.frames!=='string'||raw.frames.length!==4*Math.ceil(frames*stride/3))throw Error('Invalid frames');
 const b=Uint8Array.from(atob(raw.frames),ch=>ch.charCodeAt(0));
 if(b.length!==frames*stride)throw Error('Invalid frame length');
 const N=frames,last=N-1;
 const db=j=>j/4-60;
 const peakAt=(frame,channel)=>{
  const offset=frame*stride+(legacy?channel:channel*2);
  return legacy?db(b[offset]):(b[offset]+b[offset+1]*256-6000)/100;
 };
 const peaksText=peaks=>meter.readLevels(peaks,channels,v=>fmt(v,2),legacy);
 const highLeft=new Float64Array(N),highRight=new Float64Array(N);
 let left=-60,right=-60;
 for(let frame=0;frame<N;frame++){
  highLeft[frame]=left=Math.max(left,peakAt(frame,0));
  highRight[frame]=right=Math.max(right,peakAt(frame,1));
 }
 function draw(){
  paint=0;
  const t=clamp(time,0,raw.duration),i=clamp(Math.floor(t*5),0,last),a=i*stride+stride-7;
  const current=[peakAt(i,0),peakAt(i,1)],maximum=[highLeft[i],highRight[i]];
  const over=maximum.some(value=>value>9)?' · '+text.over:'';
  output[0].textContent=text.current+' · '+peaksText(current)+'\n'+text.maximum+' · '+peaksText(maximum)+over;
  output[0].style.color=meter.color(Math.max(...current));
  canvas(0,(ctx,w,h)=>meter.draw(ctx,w,h,{current,maximum,channels}));
  const val=b[a+2];
  output[1].textContent=(val===255?(t<2.8?text.collecting:text.noReading):fmt(db(val))+' LUFS · '+clock(t));
  canvas(1,(c,w,h)=>{
   const x=30,z=w-11,top=10,bottom=h-27,Y=v=>bottom-(clamp(v,-52,0)+52)/52*(bottom-top),X=j=>x+(z-x)*j/last;
   for(const v of [0,-12,-24,-36,-48]){const y=Y(v);segment(c,x,y,z,y,grid);c.fillStyle='#b9c9d9';c.fillText(String(v),3,y);}
   c.lineWidth=1.5;c.strokeStyle=cyan;c.beginPath();let started=false;
   for(let j=0;j<N;j++){const v=b[j*stride+stride-5];if(v===255){started=false;continue;}const xx=X(j),yy=Y(db(v));if(started)c.lineTo(xx,yy);else c.moveTo(xx,yy);started=true;}c.stroke();
   const xx=X(i);segment(c,xx,top,xx,bottom,gold);
   if(val!==255){c.fillStyle=gold;c.beginPath();c.arc(xx,Y(db(val)),4,0,Math.PI*2);c.fill();}
   c.fillStyle='#b9c9d9';c.fillText('0:00',x,bottom+13);
   c.textAlign='right';c.fillText(clock(Math.round(raw.duration)),z,bottom+13);c.textAlign='left';
  });
  const side=b[a+3]/254,mid=b[a+4]/254,tilt=b[a+5]/127-1,corr=b[a+6]===255?null:b[a+6]/127-1;
  output[2].textContent=corr===null?text.noCorrelation:text.correlation+' '+(corr>0?'+':'')+fmt(corr,2)+(corr<0?' · '+text.mono:'');
  output[2].style.color=corr!==null&&corr<0?amber:cyan;
  canvas(2,(c,w,h)=>{
   const cx=w/2,cy=(h-24)/2,R=Math.min(w/2-29,cy-7);
   segment(c,cx-R,cy,cx+R,cy,grid);segment(c,cx,cy-R,cx,cy+R,grid);
   c.strokeStyle=grid;c.beginPath();c.arc(cx,cy,R,0,Math.PI*2);c.stroke();
   c.fillStyle='#b9c9d9';c.fillText('S−',cx-R-21,cy);c.fillText('S+',cx+R+6,cy);c.fillText('M',cx+5,cy-R+4);
   if(side||mid){
    c.fillStyle='#75d4df33';c.strokeStyle=cyan;c.lineWidth=1.6;c.beginPath();
    for(let k=0;k<=60;k++){const g=k/60*2*Math.PI,co=Math.cos(g),si=Math.sin(g);
     const xx=cx+R*side*co,yy=cy-R*mid*(tilt*co+Math.sqrt(Math.max(0,1-tilt*tilt))*si);
     if(k)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();c.fill();c.stroke();
   }
   const y=h-15,x=20,end=w-20;
   segment(c,x,y,end,y,grid);segment(c,w/2,y-3,w/2,y+3,grid);
   c.fillStyle='#b9c9d9';c.fillText('−1',4,y);c.fillText('+1',end+2,y);
   if(corr!==null){c.fillStyle=corr<0?amber:green;c.beginPath();c.arc(x+(end-x)*(corr+1)/2,y,4,0,Math.PI*2);c.fill();}
  });
 }
 function queue(){if(!paint)paint=requestAnimationFrame(draw);}
 function follow(t){
  if(!Number.isFinite(t))return;
  time=t;
  pane.dataset.studioLinked='true';
  error.textContent=text.linked;
  const bin=Math.floor(t*5);
  if(bin!==lastBucket){lastBucket=bin;queue();}
 }
 root.addEventListener('b6l:analysis-time',e=>follow(e.detail));
 if(pane.dataset.studioStandalone==='true')connectStudioPlayer(raw.duration,follow);
 if(root.dataset.analysisTime!==undefined)follow(Number(root.dataset.analysisTime));
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(queue);
  observer.observe(pane);
  if(peakCard)observer.observe(peakCard);
 }
 else window.addEventListener('resize',queue,{passive:true});
 if(!pane.dataset.studioLinked)error.textContent=text.ready;
 pane.dataset.studioReady='true';queue();
}
function connectStudioPlayer(duration, follow){
 const frame=document.querySelector('[data-rx-studio-player]');
 if(!frame)return;
 function mount(){
  const Widget=window.SC?.Widget;
  if(typeof Widget!=='function')return;
  const player=Widget(frame),events=Widget.Events;
  let verified=false;
  function sync(ms){
   if(verified&&Number.isFinite(ms))follow(ms/1000);
  }
  function validate(){
   player.getDuration(ms=>{
    if(frame.hidden&&Number.isFinite(ms)&&ms>0)frame.dispatchEvent(new Event('b6l:raiox-reader-ready'));
    verified=Number.isFinite(ms)&&Math.abs(ms-duration*1000)<=1200;
    if(verified)player.getPosition(sync);
   });
  }
  player.bind(events.READY,validate);
  player.bind(events.PLAY,validate);
  player.bind(events.PLAY_PROGRESS,event=>sync(event?.currentPosition));
  player.bind(events.SEEK,event=>sync(event?.currentPosition));
  player.bind(events.FINISH,()=>sync(duration*1000));
 }
 if(typeof window.SC?.Widget==='function'){mount();return;}
 const sdk=document.createElement('script');
 sdk.src='https://w.soundcloud.com/player/api.js';
 sdk.async=true;
 sdk.onload=mount;
 document.head.append(sdk);
}
const source=new URL(pane.dataset.rxStudio,location.origin);
if(source.origin!==location.origin||!/^\/assets\/[a-z0-9-]+-rx-studio\.json$/.test(source.pathname))return;
fetch(source,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Measurement data unavailable');return r.json();}).then(load).catch(()=>{error.textContent=text.failed;});
})();
