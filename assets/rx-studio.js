(() => {
'use strict';
const pane=document.querySelector('[data-rx-studio]');
const root=document.getElementById('work-analysis');
if(!pane||!root)return;
const cards=[...pane.querySelectorAll('canvas')];
const output=[...pane.querySelectorAll('output')];
const error=pane.querySelector('[data-studio-status]');
if(cards.length!==3||output.length!==3||!error)return;
const gold='#f3cc83',cyan='#75d4df',grid='#364a60',green='#62dca0',amber='#ffce62',red='#ff747e';
const fmt=(n,d=1)=>n.toLocaleString('pt-PT',{minimumFractionDigits:d,maximumFractionDigits:d});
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
function color(p){return p>=-1?red:p>=-3?amber:green;}
function load(raw){
 if(raw.version!==1||raw.fps!==5||!Number.isFinite(raw.duration)||raw.duration<3||raw.duration>3600||typeof raw.frames!=='string'||raw.frames.length>169000)throw Error('Invalid frames');
 const b=Uint8Array.from(atob(raw.frames),ch=>ch.charCodeAt(0));
 if(b.length!==Math.ceil(raw.duration*5-0.00001)*7)throw Error('Invalid frame length');
 const N=b.length/7,last=N-1;
 const db=j=>j/4-60;
 function draw(){
  paint=0;
  const t=clamp(time,0,raw.duration),i=clamp(Math.floor(t*5),0,last),a=i*7;
  const p=[db(b[a]),db(b[a+1])],pk=Math.max(...p);
  const state=pk>=-1?'Acima da referência':pk>=-3?'Perto da referência':'Abaixo da referência';
  output[0].textContent='E '+(b[a]?fmt(p[0]):'≤ −60')+' · D '+(b[a+1]?fmt(p[1]):'≤ −60')+' dBTP · '+state;
  output[0].style.color=color(pk);
  canvas(0,(c,w,h)=>{
   const x=31,end=w-14,Y=h-26,X=v=>x+(end-x)*(clamp(v,-42,0)+42)/42;
   for (const [j,name] of ['E','D'].entries()){
    const y=24+j*38;
    c.fillStyle='#b9c9d9';c.fillText(name,12,y+9);
    c.fillStyle='#213246';c.fillRect(x,y,end-x,18);
    for(const [lo,hi,col] of [[-42,-3,green],[-3,-1,amber],[-1,0,red]]){
     const x1=X(lo),x2=X(Math.min(hi,p[j]));
     if(x2>x1){c.fillStyle=col;c.fillRect(x1,y,x2-x1,18);}
    }
    const p0=X(p[j]);if(p[j]>-42){c.fillStyle='#fff4db';c.fillRect(p0-1,y-2,2,22);}
   }
   for(const v of [-42,-30,-18,-6,0]){
    const xx=X(v);segment(c,xx,Y-9,xx,Y-3,grid);c.fillStyle='#b9c9d9';
    c.textAlign=v===0?'right':v===-42?'left':'center';c.fillText(String(v),xx,Y+7);
   }
   c.textAlign='left';
  });
  const val=b[a+2];
  output[1].textContent=(val===255?(t<2.8?'A reunir os primeiros 3 s':'Sem leitura neste ponto'):fmt(db(val))+' LUFS · '+clock(t));
  canvas(1,(c,w,h)=>{
   const x=30,z=w-11,top=10,bottom=h-27,Y=v=>bottom-(clamp(v,-52,0)+52)/52*(bottom-top),X=j=>x+(z-x)*j/last;
   for(const v of [0,-12,-24,-36,-48]){const y=Y(v);segment(c,x,y,z,y,grid);c.fillStyle='#b9c9d9';c.fillText(String(v),3,y);}
   c.lineWidth=1.5;c.strokeStyle=cyan;c.beginPath();let started=false;
   for(let j=0;j<N;j++){const v=b[j*7+2];if(v===255){started=false;continue;}const xx=X(j),yy=Y(db(v));if(started)c.lineTo(xx,yy);else c.moveTo(xx,yy);started=true;}c.stroke();
   const xx=X(i);segment(c,xx,top,xx,bottom,gold);
   if(val!==255){c.fillStyle=gold;c.beginPath();c.arc(xx,Y(db(val)),4,0,Math.PI*2);c.fill();}
   c.fillStyle='#b9c9d9';c.fillText('0:00',x,bottom+13);
   c.textAlign='right';c.fillText(clock(Math.round(raw.duration)),z,bottom+13);c.textAlign='left';
  });
  const side=b[a+3]/254,mid=b[a+4]/254,tilt=b[a+5]/127-1,corr=b[a+6]===255?null:b[a+6]/127-1;
  output[2].textContent=corr===null?'Sem correlação mensurável':'Correlação '+(corr>0?'+':'')+fmt(corr,2)+(corr<0?' · Atenção em mono':'');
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
  error.textContent='Medições do WAV original ligadas ao leitor. Os gráficos acompanham a posição da música.';
  const bin=Math.floor(t*5);
  if(bin!==lastBucket){lastBucket=bin;queue();}
 }
 root.addEventListener('b6l:analysis-time',e=>follow(e.detail));
 if(root.dataset.analysisTime!==undefined)follow(Number(root.dataset.analysisTime));
 if(typeof ResizeObserver==='function')new ResizeObserver(queue).observe(pane);
 else window.addEventListener('resize',queue,{passive:true});
 if(!pane.dataset.studioLinked)error.textContent='Medições prontas. Carrega em reproduzir no leitor para os gráficos acompanharem a música.';
 pane.dataset.studioReady='true';queue();
}
const source=new URL(pane.dataset.rxStudio,location.origin);
if(source.origin!==location.origin||!/^\/assets\/[a-z0-9-]+-rx-studio\.json$/.test(source.pathname))return;
fetch(source,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Measurement data unavailable');return r.json();}).then(load).catch(()=>{error.textContent='As medições de estúdio não carregaram. Podes ouvir a obra e usar os gráficos anteriores.';});
})();
