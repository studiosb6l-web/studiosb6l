(() => {
'use strict';
const $=id=>document.getElementById(id);
const root=$('work-analysis'),frame=document.querySelector('[data-rx-player]'),status=$('analysis-state');
if(!root||!frame||!status)return;
// Share the established public consent UI and measurement ID without loading the vendor before consent.
if(location.pathname.startsWith('/obras/')||location.pathname==='/en/works/romeo-and-juliet/'){
 const consentScript='/assets/analytics-consent.js';
 if(!document.querySelector('script[src^="'+consentScript+'"]')){
  const consent=document.createElement('script');
  consent.src=consentScript+'?v=public-intent-1';
  consent.defer=true;
  document.head.append(consent);
 }
}

const gold='#f3cc83',cyan='#76c2c6',line='#3b5067',base='#0d1622';
const ids=['wave','map','level','spectrum','spectrogram','dynamics','balance','pulse'];
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function unpack(raw){
 const bytes=Uint8Array.from(atob(raw.frames),c=>c.charCodeAt(0));
 if(raw.fps!==5||!Number.isFinite(raw.duration)||raw.duration<1||raw.duration>3600||!bytes.length||bytes.length%37||Math.abs(bytes.length/37/raw.fps-raw.duration)>.21)throw new Error('Invalid analysis data');
 const frames=[];for(let i=0;i<bytes.length;i+=37)frames.push([bytes[i]/3-72,bytes[i+1]/3-72,bytes[i+2]/255,bytes[i+3]/127-1,bytes[i+4]/100,...bytes.slice(i+5,i+37).map(v=>v)].map((v,j)=>j>=5?v-72:v));
 return {...raw,frames,wave:Array.from(atob(raw.wave),c=>c.charCodeAt(0)/255)};
}
function mount(data){
let lastPaint=-1,position=0,player=null,verified=false,clip=null; const cards={};
function prepare(){for(const id of ids){const el=$(id),r=el.getBoundingClientRect();if(!r.width)continue;el.width=Math.round(r.width);el.height=Math.round(r.height);cards[id]=[el.getContext('2d'),el.width,el.height];}draw(true);}
function chart(id,fn){if(!cards[id])return;let [c,w,h]=cards[id];c.fillStyle=base;c.fillRect(0,0,w,h);fn(c,w,h);}
function pos(c,x,h){c.fillStyle=gold;c.fillRect(Math.max(0,Math.min(x-1,c.canvas.width-2)),0,2,h);}
function mid(c,w,h){c.fillStyle=line;c.fillRect(0,h/2,w,1);}
function stroke(c,a,w,h,col,scale){c.beginPath();for(let j=0;j<a.length;j++){let x=j*w/(a.length-1),y=h-4-scale(a[j])*(h-9);if(j)c.lineTo(x,y);else c.moveTo(x,y);}c.strokeStyle=col;c.lineWidth=2;c.stroke();}
const btns=data.sections.map(([t,label])=>{let b=document.createElement('button');b.type='button';b.textContent=fmt(t)+' '+label;b.disabled=true;b.onclick=()=>{if(verified){clearClip();player.seekTo(Math.round(t*1000));}};$('chapters').append(b);return b;});
function draw(force=false){
 const t=Math.min(position,data.duration),i=Math.min(data.frames.length-1,Math.floor(t*data.fps)),fr=data.frames[i],p=t/data.duration;
 if(!force&&i===lastPaint)return;lastPaint=i;
 $('position').textContent=fmt(t)+' / '+fmt(Math.round(data.duration));
 let active=0;for(let j=0;j<data.sections.length;j++)if(t>=data.sections[j][0])active=j;btns.forEach((b,j)=>b.setAttribute('aria-current',j===active?'true':'false'));
 chart('wave',(c,w,h)=>{mid(c,w,h);data.wave.forEach((v,j)=>{let x=j*w/data.wave.length,a=v*h*.46;c.fillStyle=x<w*p?gold:'#637b94';c.fillRect(x,h/2-a,Math.max(1,w/data.wave.length-.4),2*a);});pos(c,w*p,h);});
 chart('map',(c,w,h)=>{data.sections.forEach(([s,n],j)=>{let x=s/data.duration*w,end=(data.sections[j+1]?.[0]??data.duration)/data.duration*w;c.fillStyle=active===j?'#9c7248':['#26384c','#304256','#3d5060','#4f5964','#334958'][j];c.fillRect(x+1,19,Math.max(0,end-x-2),h-38);if(end-x>72){c.fillStyle='#fff3dd';c.font='11px system-ui';c.fillText(n,x+5,h/2+4);}});pos(c,w*p,h);});
 chart('level',(c,w,h)=>{fr.slice(0,2).forEach((v,j)=>{let y=16+j*40;c.fillStyle=line;c.fillRect(24,y,w-29,23);c.fillStyle=j===0?gold:cyan;c.fillRect(24,y,(w-29)*(v+72)/72,23);c.fillStyle='#e2e8ef';c.font='14px system-ui';c.fillText(j?'D':'E',6,y+17);});});$('levelText').textContent='E '+fr[0].toFixed(1)+' dBFS   ·   D '+fr[1].toFixed(1)+' dBFS';
 chart('spectrum',(c,w,h)=>{fr.slice(5).forEach((v,j)=>{let bw=w/32,bar=2+(v+72)/72*(h-6);c.fillStyle=j<12?gold:j<23?cyan:'#abcbe2';c.fillRect(j*bw+1,h-bar,bw-2,bar);});});
 const roll=Array.from({length:61},(_,k)=>data.frames[i-60+k]||null);
 chart('spectrogram',(c,w,h)=>{roll.forEach((r,j)=>{if(!r)return;r.slice(5).forEach((v,k)=>{let q=Math.pow((v+72)/72,1.35);c.fillStyle='rgb('+[Math.round(13+234*q),Math.round(22+159*q),Math.round(34+77*q)].join(',')+')';c.fillRect(j*w/61,h-(k+1)*h/32,w/61+1,h/32+1);});});});
 chart('dynamics',(c,w,h)=>{mid(c,w,h);stroke(c,data.frames.map(r=>(r[0]+r[1])/2),w,h,cyan,v=>Math.max(0,(v+60)/60));pos(c,w*p,h);});
 chart('balance',(c,w,h)=>{c.fillStyle=line;c.fillRect(8,h/2-2,w-16,4);c.fillRect(w/2-1,14,2,h-28);let x=w/2+fr[3]*(w/2-10);c.fillStyle=gold;c.beginPath();c.arc(x,h/2,8,0,Math.PI*2);c.fill();});const bal=Math.round(fr[3]*100);$('balText').textContent=Math.abs(bal)<2?'Equilibrado':Math.abs(bal)+'% para '+(bal>0?'a direita':'a esquerda');
 chart('pulse',(c,w,h)=>{mid(c,w,h);stroke(c,roll.map(r=>r?.[4]||0),w,h,gold,v=>Math.min(1,v/2));});
}

const compStatus=$('rx-compare-status');
const comparisons=[...document.querySelectorAll('[data-rx-clip]')];
function say(message){if(compStatus)compStatus.textContent=message;}
function clearClip(){clip=null;comparisons.forEach(b=>b.setAttribute('aria-pressed','false'));}
for(const [i,b] of comparisons.entries())b.addEventListener('click',()=>{
 const start=Number(b.dataset.rxClip), length=Number(b.dataset.rxLength);
 if(!verified||!Number.isFinite(start)||!Number.isFinite(length)||start<0||length<=0||start+length>data.duration)return;
 clearClip();clip={start:start*1000,end:(start+length)*1000,armed:false};
 b.setAttribute('aria-pressed','true');
 say('Excerto '+(i===0?'A':'B')+' selecionado. Se o leitor não arrancar, carrega em ▶ acima.');
 player.seekTo(clip.start);player.play();
});
$('advanced').addEventListener('toggle',prepare);window.addEventListener('resize',prepare,{passive:true});prepare();
status.textContent='Pré-análise do WAV original. Carrega no leitor para a acompanhar.';
function fallback(){say('O leitor não está sincronizado. Podes usar os tempos indicados acima.');status.textContent='A análise do WAV está disponível, mas não sincroniza com o leitor neste navegador.';}
function connect(){
 if(typeof window.SC?.Widget!=='function'){fallback();return;}
 player=window.SC.Widget(frame);
 const E=window.SC.Widget.Events;
 let wantsPlay=false, previousProgress=null, playReported=false;
 function resetProgress(){previousProgress=null;}
 function stopProgress(){wantsPlay=false;resetProgress();}
 function observePlayback(ms){
  if(playReported||!wantsPlay||!verified||!Number.isFinite(ms))return;
  if(previousProgress===null||ms<previousProgress||ms-previousProgress>2500){previousProgress=ms;return;}
  if(ms-previousProgress<140)return;
  playReported=true;
  document.dispatchEvent(new Event('b6l:raiox-playback-start'));
 }
 function sync(ms){
  if(!verified||!Number.isFinite(ms))return;
  position=Math.min(data.duration,Math.max(0,ms/1000));
  root.dataset.analysisTime=String(position);
  if(root.querySelector('[data-rx-studio]'))root.dispatchEvent(new CustomEvent('b6l:analysis-time',{detail:position}));
  draw();
 }
 const timeout=setTimeout(()=>{if(!verified)fallback();},15000);
 function validate(){
  player.getDuration(duration=>{
   if(!Number.isFinite(duration)||duration<=0)return;
   if(frame.hidden)frame.dispatchEvent(new Event('b6l:raiox-reader-ready'));
   clearTimeout(timeout);
   verified=Math.abs(duration-data.duration*1000)<=1200;
   [...btns,...comparisons].forEach(b=>b.disabled=!verified);
   if(!verified)say('O leitor não coincide com o WAV medido. Os valores continuam disponíveis.');
   else if(!clip)say('Escolhe A ou B para ouvir o excerto.');
   if(!verified){fallback();return;}
   status.textContent='Análise do WAV original sincronizada com o tempo do leitor.';
   player.getPosition(sync);
  });
 }
 player.bind(E.READY,validate);
 player.bind(E.PLAY,()=>{wantsPlay=true;resetProgress();validate();});
 if(E.PAUSE)player.bind(E.PAUSE,stopProgress);
 player.bind(E.SEEK,e=>{
  resetProgress();
  const ms=e?.currentPosition;sync(ms);
  if(!clip||!Number.isFinite(ms))return;
  if(ms>=clip.start-600&&ms<clip.end)clip.armed=true;
  else if(clip.armed)clearClip();
 });
 player.bind(E.PLAY_PROGRESS,e=>{
  const ms=e?.currentPosition;sync(ms);observePlayback(ms);
  if(!clip||!Number.isFinite(ms))return;
  if(ms>=clip.start-600&&ms<clip.end)clip.armed=true;
  else if(clip.armed&&ms>=clip.end){clearClip();player.pause();say('Fim do excerto. Escolhe A ou B para comparar.');}
 });
 player.bind(E.FINISH,()=>{stopProgress();sync(data.duration*1000);});
}
if(typeof window.SC?.Widget==='function'){connect();return;}
const sdk=document.createElement('script');
sdk.src='https://w.soundcloud.com/player/api.js';sdk.async=true;
sdk.onload=connect;sdk.onerror=fallback;document.head.append(sdk);
}
const source=new URL(root.dataset.rxSource||'',location.origin);
if(source.origin!==location.origin||!source.pathname.startsWith('/assets/')||!source.pathname.endsWith('.json'))return;
fetch(source,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw new Error('Analysis unavailable');return r.json();}).then(unpack).then(mount).catch(()=>{status.textContent='A análise não carregou. A gravação pode ser ouvida normalmente.';});
})();
