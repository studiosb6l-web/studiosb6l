import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const consentSource = read('assets/analytics-consent.js');
const playerSource = read('assets/romeo-analysis.js');
const origin = 'https://www.studiosb6l.com';
const id = 'G-5R9B2QN6V1';

function analytics(pathname, initial, loaded=true, pageOrigin=origin) {
  let choice=initial;
  const calls=[],scripts=[],handlers={}, windowHandlers={};
  const document={
    readyState:'loading', documentElement:{lang:'en'},
    addEventListener(type, cb){(handlers[type]??=[]).push(cb);},
    createElement(){return {style:{},appendChild(){},setAttribute(){},addEventListener(){}};},
    body:{appendChild(){}}, head:{appendChild(node){scripts.push(node);}}, getElementById(){return null;}
  };
  const ctx={URL,document,location:{origin:pageOrigin,pathname,href:pageOrigin+pathname+'?private=secret@example.test#very-private'},
    localStorage:{getItem(){return choice;}}, b6lAnalyticsLoaded:loaded,
    addEventListener(type,cb){windowHandlers[type]=cb;},
    gtag(...args){calls.push(args);}};
  ctx.window=ctx;
  runInNewContext(consentSource,ctx);
  return {
    ctx,scripts,
    init:()=>handlers.DOMContentLoaded[0](),
    click(href,{official=false,licensed=false,legacy}={}){
      const anchor={href,dataset:{analyticsEvent:legacy},closest:()=>official,matches:()=>licensed};
      for(const cb of handlers.click??[])cb({target:{closest:()=>anchor}});
    },
    emit(type){for(const cb of handlers[type]??[])cb({detail:{email:'secret@example.test',href:'mailto:secret@example.test'}});},
    revoke(){choice='no';windowHandlers.storage?.({key:'studiosb6l_analytics_consent'});},
    events(){return JSON.parse(JSON.stringify([...calls,...(ctx.dataLayer??[])].filter(x=>x[0]==='event').map(x=>[...x])));}
  };
}
const event=(name,path,fields={})=>['event',name,{send_to:id,page_location:origin+path,page_referrer:'',...fields}];

test('only approved official listening links from the canonical row are measured, without URL or PII',()=>{
  const h=analytics('/catalogue.html','yes');
  const spotify='https://open.spotify.com/artist/4K6J65P6kux1MGx7n5KKtm';
  h.click(spotify);
  h.click('https://open.spotify.com/artist/unverified',{official:true});
  h.click('https://lookalike.example/artist/4K6J65P6kux1MGx7n5KKtm',{official:true});
  h.click(spotify+'?personal=secret@example.test#private',{official:true});
  assert.deepEqual(h.events(),[event('official_listening_click','/catalogue.html',{platform:'spotify'})]);
  h.revoke();
  h.click(spotify,{official:true});
  assert.equal(h.ctx['ga-disable-'+id],true);
  assert.equal(h.events().length,1);
});

test('native player engagement, artist email preparation and licensing click mean different things',()=>{
  const work=analytics('/obras/before-forever/','yes');
  work.emit('b6l:raiox-playback-start');
  work.emit('b6l:raiox-playback-start');
  assert.deepEqual(work.events(),[event('raiox_play_start','/obras/before-forever/',{track_slug:'before-forever'})]);
  const artist=analytics('/artistas/en/','yes',false);
  artist.init();
  artist.click('mailto:secret@example.test?body=private');
  assert.equal(artist.scripts.length,0);
  assert.deepEqual(artist.events(),[]);
  artist.emit('b6l:artist-enquiry-prepared');
  assert.equal(artist.scripts.length,1);
  assert.equal(artist.ctx.dataLayer[1][2].send_page_view,false);
  assert.deepEqual(artist.events(),[event('artist_enquiry_intent_click','/artistas/en/')]);
  const lic=analytics('/catalogue.html','yes');
  lic.click('/film-tv-music-licensing.html',{licensed:true});
  lic.click('mailto:secret@example.test?subject=private#proposal',{licensed:false});
  lic.click('mailto:secret@example.test?subject=private#proposal',{licensed:true});
  assert.deepEqual(lic.events(),[event('licensing_enquiry_intent_click','/catalogue.html')]);
  const configured=analytics('/film-tv-music-licensing.html','yes',false);
  configured.init();
  assert.equal(configured.ctx.dataLayer[1][2].page_location,origin+'/film-tv-music-licensing.html');
  assert.equal(configured.ctx.dataLayer[1][2].page_referrer,'');
});

test('unconsented, refused, private, unrelated and non-production paths cannot emit or load analytics',()=>{
  for(const [path,state,other] of [
    ['/artistas/en/',null],['/artistas/en/','no'],['/obras/before-forever/','no'],
    ['/conta/','yes'],['/raio-x/estudio/','yes'],['/obras/not-allowlisted/','yes'],
    ['/obras/before-forever/','yes','http://localhost:8000']
  ]){
    const h=analytics(path,state,false,other);
    h.init();h.emit('b6l:raiox-playback-start');h.emit('b6l:artist-enquiry-prepared');
    h.click('mailto:secret@example.test',{licensed:true});
    assert.deepEqual(h.events(),[]);
    assert.equal(h.scripts.length,0);
  }
  const legacy=analytics('/obras/salve-regina/','yes');
  legacy.click('https://example.test?data=secret@example.test',{legacy:'listen_external_click'});
  legacy.click('https://example.test',{legacy:'invented_event'});
  assert.deepEqual(legacy.events(),[event('listen_external_click','/obras/salve-regina/')]);
});

async function player(duration){
  const events={}, sent=[];
  const raw=JSON.parse(read('assets/before-forever-rx-data.json'));
  let durationValue=duration??raw.duration*1000;
  const elem=()=>({dataset:{},setAttribute(){},append(){},addEventListener(){},getBoundingClientRect(){return {width:0};}});
  const root=elem();
  root.dataset.rxSource='/assets/before-forever-rx-data.json';
  root.querySelector=()=>null;
  const frame=elem();
  const elements=new Map([['work-analysis',root]]);
  const document={getElementById(id){if(!elements.has(id))elements.set(id,elem());return elements.get(id);},
    querySelector(s){return s==='[data-rx-player]'?frame:null;},querySelectorAll:()=>[],
    createElement:()=>elem(),head:{append(){}},dispatchEvent(e){sent.push(e.type);}
  };
  const control={bind(event,fn){events[event]=fn;},getDuration(fn){fn(durationValue);},getPosition(fn){fn(0);}};
  const Widget=()=>control;
  Widget.Events=Object.fromEntries(['READY','PLAY','PAUSE','SEEK','PLAY_PROGRESS','FINISH'].map(k=>[k,k]));
  const window={SC:{Widget},addEventListener(){}};
  runInNewContext(playerSource,{document,window,location:{origin,pathname:'/obras/before-forever/'},URL,atob,Uint8Array,Event,
    setTimeout(){return 1;},clearTimeout(){},fetch:async()=>({ok:true,json:async()=>raw})});
  await new Promise(setImmediate);
  return {sent,trigger:(name,t)=>events[name]({currentPosition:t}),setDuration:value=>{durationValue=value;}};
}
test('real progress after verified Play counts once per view; failed plays, seek-only and repeats do not',async()=>{
  const h=await player(10);
  h.trigger('READY');
  h.trigger('PLAY_PROGRESS',100);
  h.trigger('PLAY');
  h.trigger('PLAY_PROGRESS',200);
  h.trigger('PLAY_PROGRESS',410);
  assert.deepEqual(h.sent,[]);
  const raw=JSON.parse(read('assets/before-forever-rx-data.json'));
  h.setDuration(raw.duration*1000);
  h.trigger('READY');
  h.trigger('PAUSE');
  h.trigger('SEEK',21000);
  h.trigger('PLAY_PROGRESS',21400);
  assert.deepEqual(h.sent,[]);
  h.trigger('PLAY');
  h.trigger('PLAY_PROGRESS',21500);
  h.trigger('SEEK',80000);
  h.trigger('PLAY_PROGRESS',80000);
  assert.deepEqual(h.sent,[]);
  h.trigger('PLAY_PROGRESS',80220);
  h.trigger('PAUSE');
  h.trigger('PLAY');
  h.trigger('PLAY_PROGRESS',81000);
  h.trigger('PLAY_PROGRESS',81500);
  h.trigger('FINISH');
  h.trigger('PLAY');
  h.trigger('PLAY_PROGRESS',0);
  h.trigger('PLAY_PROGRESS',300);
  assert.deepEqual(h.sent,['b6l:raiox-playback-start']);
});
