(function(){
'use strict';
const root=document.getElementById('b6l-studio-news');if(!root)return;
const restore=document.getElementById('b6l-tv-restore');
const categories=[{key:'disney',name:'Disney',symbol:'✦',url:'https://www.youtube.com/@Disney'},{key:'warner',name:'Warner Bros. Discovery',symbol:'◈',url:'https://www.youtube.com/channel/UCjmJDM5pRKbUlVIzDYYWb6g'}];
const grid=root.querySelector('.b6l-tv-grid');
const artistWindow=document.getElementById('artist-window');
if(artistWindow)artistWindow.after(root);
root.hidden=false;
root.classList.remove('b6l-tv-floating');
root.querySelector('[data-hide-all]').hidden=true;
if(restore){restore.hidden=true;restore.classList.remove('is-visible');}
function node(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
const channelLabel=node('div','b6l-tv-channel-label','CANAL DE TV · STUDIOS B6L');channelLabel.setAttribute('aria-label','Canal de TV STUDIOS B6L');root.append(channelLabel);
const translations={
pt:['CANAL DE TV · STUDIOS B6L','Ocultar','Mostrar','Ativar som','Silenciar','Vídeos oficiais','Ocultar janelas','Mostrar notícias Disney & Warner'],
en:['STUDIOS B6L · TV CHANNEL','Hide','Show','Enable sound','Mute','Official videos','Hide screens','Show Disney & Warner'],
es:['CANAL DE TV · STUDIOS B6L','Ocultar','Mostrar','Activar sonido','Silenciar','Vídeos oficiales','Ocultar pantallas','Mostrar Disney y Warner'],
fr:['CHAÎNE TV · STUDIOS B6L','Masquer','Afficher','Activer le son','Couper le son','Vidéos officielles','Masquer les écrans','Afficher Disney et Warner'],
de:['STUDIOS B6L · TV-KANAL','Ausblenden','Anzeigen','Ton einschalten','Stummschalten','Offizielle Videos','Bildschirme ausblenden','Disney & Warner anzeigen'],
ja:['STUDIOS B6L · TVチャンネル','非表示','表示','音声をオン','ミュート','公式動画','画面を隠す','DisneyとWarnerを表示'],
zh:['STUDIOS B6L · 电视频道','隐藏','显示','开启声音','静音','官方视频','隐藏屏幕','显示迪士尼和华纳'],
ar:['قناة تلفزيون · STUDIOS B6L','إخفاء','إظهار','تشغيل الصوت','كتم الصوت','فيديوهات رسمية','إخفاء الشاشات','عرض ديزني ووارنر'],
ru:['ТЕЛЕКАНАЛ · STUDIOS B6L','Скрыть','Показать','Включить звук','Без звука','Официальные видео','Скрыть экраны','Показать Disney и Warner'],
uk:['ТЕЛЕКАНАЛ · STUDIOS B6L','Сховати','Показати','Увімкнути звук','Без звуку','Офіційні відео','Сховати екрани','Показати Disney і Warner']};
function words(){const picker=document.getElementById('language');let lang=picker?.value||new URLSearchParams(location.search).get('lang')||document.documentElement.lang;try{lang=picker?.value||localStorage.getItem('b6l-language')||lang}catch(e){}return translations[String(lang).split('-')[0]]||translations.en}
const panels={};
for(const c of categories){
 const card=node('article','b6l-tv');const top=node('div','b6l-tv-top');top.append(node('span','',c.name));
 const toggle=node('button','','Ocultar');toggle.type='button';toggle.setAttribute('aria-label','Ocultar notícias '+c.name);top.append(toggle);
 const screen=node('div','b6l-tv-screen');screen.append(node('div','b6l-tv-symbol',c.symbol),node('p','','A procurar notícias recentes…'));
 const meta=node('div','b6l-tv-meta','Atualização automática de notícias');
 const actions=node('div','b6l-tv-actions');const link=node('a','','Watch on YouTube');link.href=c.url;link.target='_blank';link.rel='noopener noreferrer';
 const sound=node('button','','Ativar som');sound.type='button';sound.hidden=true;actions.append(sound);
 card.append(top,screen,meta,actions);grid.append(card);panels[c.key]={card,screen,meta,link,sound};
 toggle.onclick=()=>{if(activeChannel===c.key)setTvAudio(null);card.hidden=true;const b=root.querySelector('[data-restore-'+c.key+']');if(b)b.hidden=false};
 const button=node('button','', 'Mostrar '+c.name);button.type='button';button.hidden=true;button.setAttribute('data-restore-'+c.key,'');button.onclick=()=>{card.hidden=false;button.hidden=true};root.querySelector('.b6l-tv-head').append(button);
}
const playing={};
let activeChannel=null;
function sendPlayer(frame,func){if(!frame?.contentWindow)return;frame.contentWindow.postMessage(JSON.stringify({event:'command',func,args:[]}), 'https://www.youtube-nocookie.com');}
function setTvAudio(key){
 activeChannel=key;window.b6lTvAudioActive=!!key;
 if(key)sendPlayer(mixScreen.querySelector('iframe'),'pauseVideo');
 for(const c of categories){const p=panels[c.key];const frame=p.screen.querySelector('iframe');if(frame)sendPlayer(frame,c.key===key?'unMute':'mute');p.sound.hidden=!frame;p.sound.textContent=c.key===key?'Silenciar':'Ativar som';}
 updateLanguage();window.dispatchEvent(new CustomEvent('b6l-tv-audio',{detail:{active:!!key,channel:key}}));
}

let latestItems=[],latestVideos={channels:{}},liveConfig={channels:{}};
const warner={clips:[],index:0,version:0,timer:null,player:null,mode:'',seen:false};
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let youtubeAPI;
function getYoutubeAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(youtubeAPI)return youtubeAPI;
 youtubeAPI=new Promise(resolve=>{
  let done=false;const finish=()=>{if(done)return;done=true;resolve(window.YT?.Player?window.YT:null)};
  const previous=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=()=>{try{previous?.()}finally{finish()}};
  const script=node('script');script.async=true;script.src='https://www.youtube.com/iframe_api';script.onerror=finish;
  document.head.append(script);setTimeout(finish,8500);
 });
 return youtubeAPI;
}
const warnerLabels={
 pt:['Reproduzir vídeo','Próximo vídeo'],en:['Play video','Next video'],es:['Reproducir vídeo','Siguiente vídeo'],
 fr:['Lire la vidéo','Vidéo suivante'],de:['Video abspielen','Nächstes Video'],ja:['動画を再生','次の動画'],
 zh:['播放视频','下一个视频'],ar:['تشغيل الفيديو','الفيديو التالي'],ru:['Воспроизвести видео','Следующее видео'],uk:['Відтворити відео','Наступне відео']
};
function clipWords(){return warnerLabels[Object.keys(translations).find(key=>translations[key]===words())]||warnerLabels.en}
// Official music releases listed under the artist's Releases tab and checked on
// YouTube itself. These are distribution-provided art tracks, not music videos.
const bandClips=[['OBH7tK8HwHE','When Christmas Comes'],['zbkByhLTafM','Risen in Bethlehem'],['qbWzkS5edWk','Beyond the Horizon']];
const mixLabel={pt:'Programação B6L',en:'B6L programme',es:'Programación B6L',fr:'Programme B6L',de:'B6L-Programm',ja:'B6L番組',zh:'B6L节目',ar:'برنامج B6L',ru:'Программа B6L',uk:'Програма B6L'};
const mixCard=node('article','b6l-tv b6l-tv-mix');mixCard.setAttribute('style','grid-column:1 / -1');
const mixTop=node('div','b6l-tv-top'),mixTitle=node('span');mixTop.append(mixTitle);
const mixScreen=node('div','b6l-tv-screen');mixScreen.hidden=true;
const mixSource=node('div','b6l-tv-meta');mixSource.setAttribute('aria-live','polite');
const mixActions=node('div','b6l-tv-actions');
const mixPlay=node('button'),mixNext=node('button','b6l-tv-next');mixPlay.type=mixNext.type='button';mixNext.hidden=true;
const mixLink=node('a','','YouTube');mixLink.hidden=true;mixLink.target='_blank';mixLink.rel='noopener noreferrer';
mixActions.append(mixPlay,mixNext,mixLink);mixCard.append(mixTop,mixScreen,mixSource,mixActions);grid.append(mixCard);
const mix={queue:[],index:0,version:0,player:null,failed:new Set(),started:false};
function buildMix(videos){
 const owned=bandClips.map(([id,title])=>({id,title,source:'BANDA 6 LATINOS'}));
 const official=key=>{
  const channel=categories.find(c=>c.key===key).name;
  const clips=(Array.isArray(videos.channels?.[key])?videos.channels[key]:[]).filter(c=>c?.videoVerified===true&&/^[A-Za-z0-9_-]{11}$/.test(c.youtubeId||'')&&!owned.some(o=>o.id===c.youtubeId));
  return [...new Map(clips.map(c=>[c.youtubeId,{id:c.youtubeId,title:c.title||channel,source:channel}])).values()];
 };
 const disney=official('disney'),warner=official('warner'),queue=[];
 for(let i=0;i<Math.max(Math.ceil(owned.length/2),Math.min(3,Math.max(disney.length,warner.length)));i++){
  queue.push(owned[(i*2)%owned.length]);if(disney[i])queue.push(disney[i]);
  queue.push(owned[(i*2+1)%owned.length]);if(warner[i])queue.push(warner[i]);
 }
 return queue;
}
function clearMix(){
 ++mix.version;
 try{mix.player?.destroy?.()}catch(e){}mix.player=null;mixScreen.replaceChildren();
}
function advanceMix(){
 // End of list stops. An unavailable clip never starts again in this session.
 for(let i=mix.index+1;i<mix.queue.length;i++){
  if(mix.failed.has(mix.queue[i].id))continue;
  mix.index=i;renderMix(mix.started&&!reducedMotion.matches&&!document.hidden);return;
 }
 clearMix();mixScreen.hidden=true;mixPlay.hidden=false;mixNext.hidden=true;
 mixLink.hidden=true;mixSource.textContent='BANDA 6 LATINOS · Disney · Warner Bros. Discovery';
}
function renderMix(autoplay){
 const clip=mix.queue[mix.index];if(!clip)return;
 clearMix();const version=mix.version;
 mixScreen.hidden=false;mixPlay.hidden=true;mixNext.hidden=false;mixLink.hidden=false;
 mixLink.href='https://www.youtube.com/watch?v='+clip.id;mixSource.textContent=clip.source+' · '+clip.title;
 const frame=node('iframe');frame.title=clip.source+' · '+clip.title;
 frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
 frame.src='https://www.youtube-nocookie.com/embed/'+clip.id+'?autoplay='+Number(autoplay)+'&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);
 mixScreen.append(frame);
 // If autoplay is denied, keep native controls and the direct YouTube link.
 void getYoutubeAPI().then(YT=>{
  if(version!==mix.version||!frame.isConnected||!YT?.Player)return;
  try{mix.player=new YT.Player(frame,{events:{
   onStateChange:e=>{if(version!==mix.version)return;
    if(e.data===1){mix.started=true;if(activeChannel)setTvAudio(null);for(const panel of Object.values(panels))sendPlayer(panel.screen.querySelector('iframe'),'pauseVideo');}
    if(e.data===0)advanceMix();},
   onError:e=>{if(version!==mix.version||![100,101,150].includes(e.data))return;mix.failed.add(clip.id);advanceMix();}
  }})}catch(e){}
 });
}
mixSource.textContent='BANDA 6 LATINOS · Disney · Warner Bros. Discovery';
mixPlay.onclick=()=>{mix.queue=buildMix(latestVideos);mix.index=0;mix.started=false;mix.failed.clear();renderMix(false);};
mixNext.onclick=advanceMix;
const disneyPanel=panels.disney;
const disneyChannel=categories[0].url;
const warnerChannel=categories[1].url;
const disneyNext=node('button','b6l-tv-next');disneyNext.type='button';disneyNext.hidden=true;
disneyPanel.card.querySelector('.b6l-tv-actions').append(disneyNext,disneyPanel.link);

const disney={clips:[],index:0,version:0,timer:null,player:null,mode:'',unavailable:new Set()};
function clearDisney(){
 ++disney.version;clearTimeout(disney.timer);disney.timer=null;
 try{disney.player?.destroy?.()}catch(e){}
 disney.player=null;disney.mode='';
}
function nextDisney(mode){
 for(let n=1;n<disney.clips.length;n++){
  const index=(disney.index+n)%disney.clips.length;
  if(disney.unavailable.has(disney.clips[index].youtubeId))continue;
  disney.index=index;renderDisney(mode);return;
 }
}
function renderDisney(mode){
 const p=disneyPanel,clip=mode==='unavailable'?null:disney.clips[disney.index];
 if(activeChannel==='disney')setTvAudio(null);
 clearDisney();disney.mode=mode;const version=disney.version;
 p.screen.replaceChildren();p.sound.hidden=true;p.sound.onclick=null;
 p.link.hidden=false;p.link.href=clip?'https://www.youtube.com/watch?v='+clip.youtubeId:disneyChannel;
 p.meta.textContent=clip?.title||words()[5]+' · Disney';
 disneyNext.hidden=disney.clips.filter(c=>!disney.unavailable.has(c.youtubeId)).length<2;
 updateLanguage();
 if(!clip){
  const link=node('a','','YouTube · Disney');link.href=disneyChannel;link.target='_blank';link.rel='noopener noreferrer';
  p.screen.append(link);return;
 }
 if(mode==='preview'){
  const img=node('img','b6l-tv-poster');img.alt='';img.loading='lazy';img.src='https://i.ytimg.com/vi/'+clip.youtubeId+'/hqdefault.jpg';
  img.onerror=()=>img.remove();
  const play=node('button','b6l-tv-poster-button',clipWords()[0]);play.type='button';
  play.onclick=()=>renderDisney('manual');p.screen.append(img,play);
  return;
 }
 const frame=node('iframe');frame.title=clip.title||'Disney';frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
 frame.src='https://www.youtube-nocookie.com/embed/'+clip.youtubeId+'?autoplay=1&mute=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);
 p.screen.append(frame);p.sound.hidden=false;p.sound.onclick=()=>setTvAudio(activeChannel==='disney'?null:'disney');updateLanguage();
 let started=false;
 const fallback=()=>{if(version===disney.version&&!started)renderDisney('preview')};
 const failed=e=>{
  if(version!==disney.version)return;
  // Respect region and embed restrictions. Try a different official clip, not
  // a different route to the restricted clip. Each failed ID is excluded.
  if([100,101,150].includes(e.data)){
   disney.unavailable.add(clip.youtubeId);
   if(disney.clips.some(c=>!disney.unavailable.has(c.youtubeId)))nextDisney(mode);
   else renderDisney('unavailable');
  }else renderDisney('preview');
 };
 // A blocked IFrame API must not leave the autoplay screen stranded.
 if(mode==='auto')disney.timer=setTimeout(fallback,13000);
 void getYoutubeAPI().then(YT=>{
  if(version!==disney.version||!frame.isConnected||!YT?.Player)return;
  try{disney.player=new YT.Player(frame,{events:{
   onStateChange:e=>{
    if(version!==disney.version)return;
    if(e.data===1){started=true;clearTimeout(disney.timer)}
    if(e.data===0)nextDisney(mode);
   },
   onAutoplayBlocked:mode==='auto'?fallback:()=>{},onError:failed
  }})}catch(e){}
 });
}
disneyNext.onclick=()=>nextDisney(disney.mode==='preview'?'preview':'manual');

const warnerPanel=panels.warner;
const warnerNext=node('button','b6l-tv-next');warnerNext.type='button';warnerNext.hidden=true;
warnerPanel.card.querySelector('.b6l-tv-actions').append(warnerNext,warnerPanel.link);
function clearWarner(){
 ++warner.version;clearTimeout(warner.timer);warner.timer=null;
 try{warner.player?.destroy?.()}catch(e){}
 warner.player=null;warner.mode='';
}
function visible(card){const r=card.getBoundingClientRect();return !document.hidden&&!card.hidden&&r.bottom>0&&r.top<window.innerHeight}
function nextWarner(mode){
 if(warner.clips.length<2)return;
 warner.index=(warner.index+1)%warner.clips.length;renderWarner(mode);
}
function startWarnerPreviewTimer(){
 if(warner.clips.length<2||reducedMotion.matches)return;
 const version=warner.version;
 warner.timer=setTimeout(()=>{
  if(version!==warner.version||warner.mode!=='preview'||reducedMotion.matches)return;
  if(!visible(warnerPanel.card)||warnerPanel.card.contains(document.activeElement)){startWarnerPreviewTimer();return}
  nextWarner('preview');
 },10000);
}
function renderWarner(mode){
 const p=warnerPanel,clip=warner.clips[warner.index];if(!clip)return;
 if(activeChannel==='warner')setTvAudio(null);
 clearWarner();warner.mode=mode;const version=warner.version;
 p.screen.replaceChildren();p.sound.hidden=true;p.sound.onclick=null;
 p.meta.textContent=clip.title||'Warner Bros.';
 p.link.hidden=false;p.link.href='https://www.youtube.com/watch?v='+clip.youtubeId;
 warnerNext.hidden=warner.clips.length<2;
 warnerNext.textContent=clipWords()[1];
 if(mode==='preview'){
  const img=node('img','b6l-tv-poster');img.alt='';img.loading='lazy';img.src='https://i.ytimg.com/vi/'+clip.youtubeId+'/hqdefault.jpg';
  img.onerror=()=>img.remove();
  const play=node('button','b6l-tv-poster-button',clipWords()[0]);play.type='button';
  play.onclick=()=>renderWarner('manual');p.screen.append(img,play);
  startWarnerPreviewTimer();return;
 }
 const frame=node('iframe');frame.title=clip.title||'Warner Bros.';frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
 const list=warner.clips.slice(warner.index+1).concat(warner.clips.slice(0,warner.index)).map(x=>x.youtubeId).join(',');
 frame.src='https://www.youtube-nocookie.com/embed/'+clip.youtubeId+'?autoplay=1&mute=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(list?'&playlist='+encodeURIComponent(list):'');
 p.screen.append(frame);p.sound.hidden=false;p.sound.onclick=()=>setTvAudio(activeChannel==='warner'?null:'warner');updateLanguage();
 const fallback=()=>{if(version===warner.version&&!warner.seen&&!p.card.contains(document.activeElement)&&activeChannel!=='warner')renderWarner('preview')};
 warner.seen=false;
 if(mode==='auto')warner.timer=setTimeout(fallback,13000);
 void getYoutubeAPI().then(YT=>{
  if(version!==warner.version||!frame.isConnected||!YT?.Player)return;
  try{warner.player=new YT.Player(frame,{events:{
   onStateChange:e=>{if(version!==warner.version)return;if(e.data===1){warner.seen=true;clearTimeout(warner.timer)}},
   onAutoplayBlocked:fallback,onError:fallback
  }})}catch(e){}
 });
}
warnerNext.onclick=()=>nextWarner(warner.mode==='preview'?'preview':'manual');

function draw(items,videos){
 for(const c of categories){
  const p=panels[c.key];
  const clips=(videos.channels&&videos.channels[c.key]||[]).filter(x=>x.videoVerified===true&&/^[A-Za-z0-9_-]{11}$/.test(x.youtubeId||''));
  const article=items.find(x=>Array.isArray(x.categories)&&x.categories.includes(c.key)&&x.title&&x.url);
  const live=liveConfig.channels?.[c.key];const liveId=live?.enabled===true&&live?.verified===true&&/^[A-Za-z0-9_-]{11}$/.test(live.youtubeId||'')&&(!live.expiresAt||Date.parse(live.expiresAt)>Date.now())?live.youtubeId:null;
  if(c.key==='disney'&&!liveId){
   const unique=Array.from(new Map(clips.map(x=>[x.youtubeId,x])).values());
   const previous=disney.clips[disney.index]?.youtubeId;
   const index=unique.findIndex(x=>x.youtubeId===previous);
   disney.clips=unique;
   disney.unavailable=new Set(unique.filter(c=>disney.unavailable.has(c.youtubeId)).map(c=>c.youtubeId));
   const available=unique.filter(c=>!disney.unavailable.has(c.youtubeId));
   if(disney.mode&&((disney.mode==='unavailable'&&!available.length)||(index>=0&&disney.mode!=='unavailable')||(!previous&&!unique.length))){
    disney.index=Math.max(index,0);disneyNext.hidden=available.length<2;continue;
   }
   disney.index=Math.max(0,unique.findIndex(c=>!disney.unavailable.has(c.youtubeId)));playing[c.key]=null;
   renderDisney(!available.length?'unavailable':reducedMotion.matches?'preview':'auto');continue;
  }
  if(c.key==='disney'&&disney.mode){clearDisney();disney.clips=[];disneyNext.hidden=true;}
  if(c.key==='warner'&&!liveId&&clips.length){
   const unique=Array.from(new Map(clips.map(x=>[x.youtubeId,x])).values());
   const previous=warner.clips[warner.index]?.youtubeId;
   warner.clips=unique;
   const index=unique.findIndex(x=>x.youtubeId===previous);
   if(warner.mode&&index>=0){warner.index=index;warnerNext.hidden=unique.length<2;continue}
   warner.index=0;playing[c.key]=null;
   renderWarner(reducedMotion.matches?'preview':'auto');continue;
  }
  if(c.key==='warner'&&warner.mode){clearWarner();warner.clips=[];warnerNext.hidden=true}
  const clip=clips[0];
  const showNews=false; // Video channels must never be interrupted by text news.
  const signature=liveId?'live:'+liveId:(clip?'video:'+clip.youtubeId:c.key+':official-uploads');
  if(playing[c.key]===signature)continue;
  if(activeChannel===c.key)setTvAudio(null);
  playing[c.key]=signature;p.screen.replaceChildren();p.sound.hidden=true;p.sound.onclick=null;
  const chosen=clip||null;p.link.hidden=false;p.link.href=c.url;
  if(chosen){p.link.href='https://www.youtube.com/watch?v='+chosen.youtubeId;p.meta.textContent=(chosen.source||c.name)+' · '+(chosen.published?new Date(chosen.published).toLocaleDateString():'');}
  else p.meta.textContent='A aguardar vídeos oficiais e notícias verificadas';
  if(liveId){
   const frame=node('iframe');frame.title='Emissão oficial em direto · '+c.name;frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
   frame.src='https://www.youtube-nocookie.com/embed/'+liveId+'?autoplay=1&mute=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);
   p.screen.append(frame);p.sound.hidden=false;p.sound.textContent='Ativar som';p.sound.onclick=()=>setTvAudio(activeChannel===c.key?null:c.key);p.meta.textContent='Emissão oficial em direto · '+c.name;
   p.link.href='https://www.youtube.com/watch?v='+liveId;
  }else if(clip){
   const frame=node('iframe');frame.title='Vídeo oficial '+c.name;frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
   const playlist=clips.map(x=>x.youtubeId).slice(1,15).join(',');
   const base='https://www.youtube-nocookie.com/embed/'+clip.youtubeId+'?autoplay=1&mute=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'&loop=1&playlist='+encodeURIComponent(playlist||clip.youtubeId);
   frame.src=base;p.screen.append(frame);p.sound.hidden=false;
   p.sound.textContent='Ativar som';
   p.sound.onclick=()=>setTvAudio(activeChannel===c.key?null:c.key);
  }else if(c.key==='warner'||c.key==='disney'){
   // Fallback to the official Warner Bros. uploads playlist until API validation populates clips.
   const frame=node('iframe');frame.title=c.name+' — vídeos oficiais';frame.allow='autoplay; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
   frame.src='https://www.youtube-nocookie.com/embed/videoseries?list='+(c.key==='warner'?'UUjmJDM5pRKbUlVIzDYYWb6g':'UU_5niPa-d35gg88HaS7RrIw')+'&autoplay=1&mute=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);
   p.screen.append(frame);p.sound.hidden=false;p.sound.textContent='Ativar som';p.sound.onclick=()=>setTvAudio(activeChannel===c.key?null:c.key);
   p.meta.textContent='Canal oficial '+c.name+' · vídeos recentes';p.link.href=c.key==='warner'?warnerChannel:disneyChannel;
  }else if(article){p.screen.append(node('div','b6l-tv-symbol',c.symbol),node('p','',article.title))}
  else p.screen.append(node('div','b6l-tv-symbol',c.symbol),node('p','','A aguardar vídeos oficiais disponíveis para incorporação.'));
 }
}
async function refresh(){
 try{
  const [news,video,live]=await Promise.all([
   fetch('/assets/music-news.json',{cache:'no-store'}).then(r=>r.ok?r.json():{items:[]}).catch(()=>({items:[]})),
   fetch('/assets/studio-videos.json',{cache:'no-store'}).then(r=>r.ok?r.json():{channels:{}}).catch(()=>({channels:{}})),
   fetch('/assets/studio-live.json',{cache:'no-store'}).then(r=>r.ok?r.json():{channels:{}}).catch(()=>({channels:{}}))
  ]);
  latestItems=news.items||[];latestVideos=video;liveConfig=live;draw(latestItems,latestVideos);updateLanguage();
 }catch(e){}
}
const watchWords={pt:'Ver no YouTube',en:'Watch on YouTube',es:'Ver en YouTube',fr:'Regarder sur YouTube',de:'Auf YouTube ansehen',ja:'YouTube で見る',zh:'在 YouTube 上观看',ar:'شاهد على YouTube',ru:'Смотреть на YouTube',uk:'Дивитися на YouTube'};
function updateLanguage(){
 const t=words();channelLabel.textContent=t[0];
 const watchLabel=watchWords[Object.keys(translations).find(key=>translations[key]===t)]||watchWords.en;
 mixLink.textContent=watchLabel;
 mixTitle.textContent=mixLabel[Object.keys(translations).find(key=>translations[key]===t)]||mixLabel.en;
 [mixPlay.textContent,mixNext.textContent]=clipWords();
 root.querySelector('[data-hide-all]').textContent=({pt:'Fechar',es:'Cerrar',fr:'Fermer',de:'Schließen'})[document.documentElement.lang]||'Close';if(restore)restore.textContent='TV · Radio';
 for(const c of categories){const p=panels[c.key];const top=p.card.querySelector('.b6l-tv-top button');if(top){top.textContent=t[1];top.setAttribute('aria-label',t[1]+' '+c.name)}
 const restoreButton=root.querySelector('[data-restore-'+c.key+']');if(restoreButton)restoreButton.textContent=t[2]+' '+c.name;
 p.sound.textContent=activeChannel===c.key?t[4]:t[3];p.link.textContent=watchLabel;
 if(c.key==='disney'&&disney.mode){
  disneyNext.textContent=clipWords()[1];
  const preview=p.screen.querySelector('.b6l-tv-poster-button');if(preview)preview.textContent=clipWords()[0];
 }else if(c.key==='warner'&&warner.mode){
  warnerNext.textContent=clipWords()[1];
  const preview=p.screen.querySelector('.b6l-tv-poster-button');if(preview)preview.textContent=clipWords()[0];
 }else if(p.screen.querySelector('iframe'))p.meta.textContent=t[5]+' · '+c.name;
 }
}
document.getElementById('language')?.addEventListener('change',updateLanguage);
window.addEventListener('pageshow',updateLanguage);
updateLanguage();refresh();setInterval(refresh,300000);
})();
