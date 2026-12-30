import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const source = read('assets/analytics-consent.js');
const origin = 'https://www.studiosb6l.com';
const id = 'G-5R9B2QN6V1';

function analytics(pathname, initial, loaded=true, pageOrigin=origin, {search='',manual=null}={}) {
  let choice=initial;
  const calls=[],scripts=[],handlers={}, windowHandlers={};
  const document={
    readyState:'loading', documentElement:{lang:'en'},
    addEventListener(type, cb){(handlers[type]??=[]).push(cb);},
    createElement(){return {style:{},appendChild(){},setAttribute(){},addEventListener(){}};},
    body:{appendChild(){}}, head:{appendChild(node){scripts.push(node);}}, getElementById(){return null;}
  };
  const ctx={URL,URLSearchParams,document,location:{origin:pageOrigin,pathname,search,href:pageOrigin+pathname+'?private=secret@example.test#very-private'},
    localStorage:{getItem(k){return k==='b6l-language-manual'?manual:choice;}}, b6lAnalyticsLoaded:loaded,
    addEventListener(type,cb){windowHandlers[type]=cb;},
    gtag(...args){calls.push(args);}};
  ctx.window=ctx;
  runInNewContext(source,ctx);
  return {
    ctx,scripts,
    init:()=>handlers.DOMContentLoaded[0](),
    click(href,{official=false,licensed=false,legacy}={}){
      const anchor={href,dataset:{analyticsEvent:legacy},closest:()=>official,matches:()=>licensed};
      for(const cb of handlers.click??[])cb({target:{closest:()=>anchor}});
    },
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

test('direct licensing CTA clicks are intent, with no email, body, raw href or submission analytics',()=>{
  for(const path of ['/','/catalogue.html']){
    const h=analytics(path,'yes');
    h.click('/film-tv-music-licensing.html',{licensed:true});
    h.click('mailto:secret@example.test?subject=private#proposal',{licensed:false});
    h.click('mailto:secret@example.test?subject=private#proposal',{licensed:true});
    assert.deepEqual(h.events(),[event('licensing_enquiry_intent_click',path)]);
  }
  assert.doesNotMatch(read('artistas/en/index.html'),/analytics-consent|googletagmanager|artist_enquiry_intent/);
});

test('unconsented, refused, private, unrelated and non-production paths cannot emit or load analytics',()=>{
  for(const [path,state,other] of [
    ['/catalogue.html',null],['/catalogue.html','no'],['/artistas/en/','yes'],
    ['/conta/','yes'],['/raio-x/estudio/','yes'],['/obras/before-forever/','yes'],
    ['/catalogue.html','yes','http://localhost:8000']
  ]){
    const h=analytics(path,state,false,other);
    h.init();h.click('mailto:secret@example.test',{licensed:true});
    assert.deepEqual(h.events(),[]);
    assert.equal(h.scripts.length,0);
  }
  const legacy=analytics('/obras/salve-regina/','yes');
  legacy.click('https://example.test?data=secret@example.test',{legacy:'listen_external_click'});
  legacy.click('https://example.test',{legacy:'invented_event'});
  assert.deepEqual(legacy.events(),[event('listen_external_click','/obras/salve-regina/')]);
});

test('the existing tag config disables advertising user-data processing and never forwards query fields to custom events',()=>{
  const h=analytics('/catalogue.html','yes',false);
  h.init();
  const commands=h.ctx.dataLayer.map(item=>[...item]);
  assert.equal(commands[0][0],'consent');
  assert.equal(commands[0][2].ad_user_data,'denied');
  assert.equal(commands[0][2].ad_personalization,'denied');
  assert.equal(commands[2][2].page_location,origin+'/catalogue.html');
  assert.equal(commands[2][2].page_referrer,'');
  assert.equal(commands[2][2].send_page_view,true);
});


test('every added public route loads the same consent gate exactly once',()=>{
  const publicPages = [
    '/es.html', '/en.html', '/fr.html', '/de.html', '/ja.html', '/zh.html', '/ar.html', '/uk.html', '/ru.html',
    '/licenciamento/',
    '/obras/the-wonderful-world-of-oz/', '/en/works/the-wonderful-world-of-oz/', '/obras/moyo-wa-afrika/'
  ];
  for (const path of publicPages) {
    const file = path.slice(1)+(path.endsWith('/')?'index.html':'');
    assert.equal((read(file).match(/analytics-consent\.js/g)??[]).length,1,path);
    for(const state of [null,'no','yes']){
      const h=analytics(path,state,false);
      h.init();
      assert.equal(h.scripts.length,state==='yes'?1:0,path);
      const config=(h.ctx.dataLayer??[]).find(x=>x[0]==='config');
      if(state==='yes'){
        assert.equal(config[2].page_location,origin+path);
        assert.equal(config[2].page_referrer,'');
        assert.equal(config[2].send_page_view,true);
      }else assert.equal(config,undefined);
      h.click('mailto:secret@example.test?subject=private',{licensed:true});
      assert.deepEqual(h.events(),[],path+' does not add custom click tracking');
    }
  }
});

test('the public opportunity overview does not turn on measurement for applications or member tools',()=>{
  for(const path of ['/oportunidades/ver/', '/conta/', '/label/', '/mesa-de-stems/', '/raio-x/estudio/']){
    const h=analytics(path,'yes',false);
    h.init();
    assert.equal(h.scripts.length,0,path);
    assert.equal(h.ctx.dataLayer,undefined,path);
  }
  assert.doesNotMatch(read('pt.html'),/analytics-consent\.js/,'Portuguese redirect must not create a second page view');
});

test('opportunity language redirects do not report an extra view and both final pages require consent',()=>{
  for (const file of ['oportunidades/index.html','oportunidades/pt/index.html']) {
    const retired=read(file);
    assert.match(retired,/<meta name="robots" content="noindex,follow">/);
    assert.doesNotMatch(retired,/analytics-consent\.js|googletagmanager|<script\b/i);
  }
  const variants=[
    ['/oportunidades/',{search:'?lang=pt'},false],
    ['/oportunidades/',{manual:'pt'},false],
    ['/oportunidades/',{search:'?lang=en',manual:'pt'},true],
    ['/oportunidades/pt/',{search:'?lang=en'},false],
    ['/oportunidades/pt/',{search:'?lang=pt'},true],
    ['/oportunidades/pt/',{manual:'en'},true]
  ];
  for(const [path,prefs,destination] of variants){
    for(const consent of [null,'no','yes']){
      const x=analytics(path,consent,false,origin,prefs);
      x.init();
      const sent=destination&&consent==='yes';
      assert.equal(x.scripts.length,sent?1:0,path);
      const cfg=(x.ctx.dataLayer??[]).find(q=>q[0]==='config');
      if(sent) assert.equal(cfg[2].page_location,origin+path);
      else assert.equal(cfg,undefined);
    }
  }
});
