import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const script=readFileSync(new URL('../assets/studio-news-tv.js',import.meta.url),'utf8');

class Element {
 constructor(tag){this.events={};this.tag=tag;this.children=[];this.attrs=new Map();this.classList={remove(){}};this.isConnected=true;}
 append(...nodes){this.children.push(...nodes)}
 after(){}
 replaceChildren(){this.children=[]}
 addEventListener(name,fn){this.events[name]=fn}
 setAttribute(name,value){this.attrs.set(name,value)}
 querySelector(selector){
  if(selector.includes(' ')){const [p,c]=selector.split(' ');return this.querySelector(p)?.querySelector(c)||null}
  const match=node=>selector.startsWith('.')?node.className===selector.slice(1)
   :selector.startsWith('[')?node.attrs.has(selector.slice(1,-1)):node.tag===selector;
  for(const node of this.children){if(match(node))return node;const found=node.querySelector(selector);if(found)return found}
  return null;
 }
 getBoundingClientRect(){return {top:0,bottom:400}}
 contains(){return false}
}

async function setup({clips=[{youtubeId:'9Cxddxzuvk8',title:'Disney clip',videoVerified:true},
 {youtubeId:'VuOFRZBsf3Q',title:'Next clip',videoVerified:true}],warnerClips=[],api=true,reduce=false}={}){
 const root=new Element('section'),head=new Element('div'),grid=new Element('div'),hide=new Element('button');
 head.className='b6l-tv-head';grid.className='b6l-tv-grid';hide.setAttribute('data-hide-all','');
 head.append(hide);root.append(head,grid);
 const language=new Element('select');language.value='pt';
 const document={documentElement:{lang:'pt'},head:new Element('head'),
 getElementById:id=>id==='b6l-studio-news'?root:id==='language'?language:null,createElement:tag=>new Element(tag)};
 const timers=new Map();let sequence=0;
 const players=[];
 const window={matchMedia:()=>({matches:reduce}),addEventListener(){},dispatchEvent(){},innerHeight:900};
 if(api)window.YT={Player:class {constructor(frame,{events}){players.push(events)}destroy(){}}};
 runInNewContext(script,{window,document,URLSearchParams,location:{origin:'https://www.studiosb6l.com',search:''},
  fetch:async path=>({ok:true,json:async()=>path.includes('studio-videos')?{channels:{disney:clips,warner:warnerClips}}:{}}),
  setTimeout:(fn,delay)=>{const id=++sequence;timers.set(id,{fn,delay});return id},
  clearTimeout:id=>timers.delete(id),setInterval(){},CustomEvent:class{}});
 await new Promise(resolve=>setImmediate(resolve));
 const card=grid.children[0],warner=grid.children[1];
 return {card,warner,mix:grid.children[2],screen:card.querySelector('.b6l-tv-screen'),timers,players,language};
}

test('Disney recovers from blocked autoplay with a localized play button and official link',async()=>{
 const {card,screen,players,warner,language}=await setup();
 assert.equal(card.querySelector('.b6l-tv-next').textContent,'Próximo vídeo');
 const first=screen.querySelector('iframe');
 assert.match(first.src,/youtube-nocookie\.com\/embed\/9Cxddxzuvk8\?autoplay=1/);
 assert.equal(first.referrerPolicy,'strict-origin-when-cross-origin');
 players[0].onAutoplayBlocked();
 assert.equal(screen.querySelector('iframe'),null);
 const play=screen.querySelector('.b6l-tv-poster-button');
 assert.equal(play.textContent,'Reproduzir vídeo');
 language.value='en';language.events.change();
 assert.equal(play.textContent,'Play video');
 assert.equal(card.querySelector('.b6l-tv-next').textContent,'Next video');
 assert.equal(card.querySelector('a').href,'https://www.youtube.com/watch?v=9Cxddxzuvk8');
 play.onclick();
 assert.match(screen.querySelector('iframe').src,/9Cxddxzuvk8/);
 assert.match(warner.querySelector('iframe').src,/UUjmJDM5pRKbUlVIzDYYWb6g/);
 await new Promise(resolve=>setImmediate(resolve));
 players[1].onError({data:5});
 assert.equal(screen.querySelector('iframe'),null);
 assert.ok(screen.querySelector('.b6l-tv-poster-button'));
});

test('Disney advances after playback or when a visitor selects the next video',async()=>{
 const {card,screen,players,timers}=await setup();
 players[0].onStateChange({data:1});
 assert.ok(![...timers.values()].some(t=>t.delay===13000));
 players[0].onStateChange({data:0});
 assert.match(screen.querySelector('iframe').src,/VuOFRZBsf3Q/);
 card.querySelector('.b6l-tv-next').onclick();
 assert.match(screen.querySelector('iframe').src,/9Cxddxzuvk8/);
});

test('Disney still recovers when the IFrame API cannot load',async()=>{
 const {screen,timers}=await setup({api:false});
 [...timers.values()].find(t=>t.delay===13000).fn();
 assert.ok(screen.querySelector('.b6l-tv-poster-button'));
});

test('Disney respects reduced motion and navigates to the official channel when feed is empty',async()=>{
 const {screen}=await setup({reduce:true});
 assert.equal(screen.querySelector('iframe'),null);
 assert.ok(screen.querySelector('.b6l-tv-poster-button'));
 const empty=await setup({clips:[{youtubeId:'9Cxddxzuvk8',videoVerified:false}]});
 assert.equal(empty.screen.querySelector('a').href,'https://www.youtube.com/@Disney');
 assert.equal(empty.card.querySelector('.b6l-tv-next').hidden,true);
});

test('Disney skips unavailable embeds once and returns to the official channel when all fail',async()=>{
 const {card,screen,players}=await setup();
 players[0].onError({data:150});
 assert.match(screen.querySelector('iframe').src,/VuOFRZBsf3Q/);
 assert.equal(card.querySelector('.b6l-tv-next').hidden,true);
 await new Promise(resolve=>setImmediate(resolve));
 players[1].onError({data:100});
 assert.equal(screen.querySelector('iframe'),null);
 assert.equal(screen.querySelector('a').href,'https://www.youtube.com/@Disney');
});

const verified=(youtubeId,title,videoVerified=true)=>({youtubeId,title,videoVerified});

test('B6L programme waits for a visitor, then alternates labelled official videos and stops at the end',async()=>{
 const {mix,players,language}=await setup({clips:[verified('9Cxddxzuvk8','Disney clip')],warnerClips:[verified('L0-btTzwA7w','Warner clip')]});
 const screen=mix.querySelector('.b6l-tv-screen'),actions=mix.querySelector('.b6l-tv-actions');
 const play=actions.children[0],source=mix.querySelector('.b6l-tv-meta');
 assert.equal(screen.querySelector('iframe'),null);
 assert.equal(mix.querySelector('.b6l-tv-top').children[0].textContent,'Programação B6L');
 language.value='en';language.events.change();
 assert.equal(play.textContent,'Play video');
 play.onclick();
 for(const [id,channel,autoplay] of [['OBH7tK8HwHE','BANDA 6 LATINOS',0],['9Cxddxzuvk8','Disney',1],['zbkByhLTafM','BANDA 6 LATINOS',1],['L0-btTzwA7w','Warner Bros. Discovery',1],['qbWzkS5edWk','BANDA 6 LATINOS',1],['OBH7tK8HwHE','BANDA 6 LATINOS',1]]){
  assert.ok(screen.querySelector('iframe').src.includes(`/embed/${id}?autoplay=${autoplay}`));
  assert.equal(mix.querySelector('a').href,`https://www.youtube.com/watch?v=${id}`);
  assert.ok(source.textContent.startsWith(channel+' · '));
  await new Promise(resolve=>setImmediate(resolve));
  const player=players.at(-1);player.onStateChange({data:1});player.onStateChange({data:0});
 }
 assert.equal(screen.querySelector('iframe'),null);
 assert.equal(play.hidden,false);
});

test('B6L programme excludes unverified items and skips errors without autoplay when not started',async()=>{
 const {mix,players}=await setup({clips:[verified('9Cxddxzuvk8','Unavailable clip')],warnerClips:[verified('L0-btTzwA7w','Unverified',false)]});
 const screen=mix.querySelector('.b6l-tv-screen'),actions=mix.querySelector('.b6l-tv-actions');
 actions.children[0].onclick();
 actions.children[1].onclick();
 await new Promise(resolve=>setImmediate(resolve));
 players.at(-1).onError({data:150});
 assert.match(screen.querySelector('iframe').src,/zbkByhLTafM\?autoplay=0/);
 actions.children[1].onclick();
 assert.match(screen.querySelector('iframe').src,/qbWzkS5edWk\?autoplay=0/);
 actions.children[1].onclick();
 actions.children[1].onclick();
 assert.equal(screen.querySelector('iframe'),null);
});
