import assert from 'node:assert/strict';
import {readFileSync as file,readdirSync as dir} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
const script=file('assets/rx-studio-language.js','utf8');
const langScript=file('assets/rx-language.js','utf8');
const languages=['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
const page=path=>file(path,'utf8');

test('all ten catalogue locales have complete studio labels and runtime messages',()=>{
 const context={};
 runInNewContext(script,context);
 const {resolve}=context.B6LRxStudioLanguage;
 const headings=new Set();
 for(const lang of languages){
  const copy=resolve(lang);
  assert.equal(copy.lang,lang);
  assert.equal(Object.keys(copy.text).length,26);
  assert.ok(Object.values(copy.text).every(value=>typeof value==='string'&&value.length>0),lang);
  assert.match(copy.text.peakHelp,/\+9/,lang);
  headings.add(copy.text.peak);
 }
 assert.equal(headings.size,10);
 assert.equal(resolve('unsupported','en').lang,'en');
 assert.equal(resolve('PT-PT','en').lang,'pt');
});

test('the catalogue and work links preserve the selected language and anchor',()=>{
 const location=new URL('https://www.studiosb6l.com/raio-x/?lang=fr');
 const catalogLink={href:'/obras/romeo-e-julieta/#listen'};
 const catalog={dataset:{rxCatalog:'true'},querySelectorAll:s=>s==='.rx-home-grid a'?[catalogLink]:[]};
 runInNewContext(langScript,{location,URL,URLSearchParams,document:{documentElement:{},querySelector:()=>catalog}});
 assert.equal(catalogLink.href,'/obras/romeo-e-julieta/?lang=fr#listen');
 const workLink={href:'/obras/before-forever/#listen'};
 const title={dataset:{studioCopy:'title'}};
 const canvas={dataset:{studioLabel:'peakLabel'},setAttribute(key,value){this[key]=value;}};
 const section={querySelectorAll:s=>s==='[data-studio-copy]'?[title]:[canvas]};
 const context={location,URL,URLSearchParams,document:{documentElement:{lang:'pt'},querySelectorAll:()=>[workLink]}};
 runInNewContext(script,context);
 context.B6LRxStudioLanguage.apply(section);
 assert.equal(section.lang,'fr');
 assert.equal(title.textContent,'Mesures de studio');
 assert.equal(canvas['aria-label'],'Crêtes vraies des canaux gauche et droit');
 assert.equal(workLink.href,'/obras/before-forever/?lang=fr#listen');
});

test('the eleven works and the English edition load the localized studio section',()=>{
 const recordings=dir('assets').filter(path=>path.endsWith('-rx-studio.json'));
 assert.equal(recordings.length,11);
 for(const name of recordings){
  const slug=name.replace(/-rx-studio\.json$/,'');
  const html=page('obras/'+slug+'/index.html');
  assert.match(html,/rx-studio-language\.js/);
  assert.match(html,/data-studio-label="peakLabel"/);
 }
 const en=page('en/works/romeo-and-juliet/index.html');
 assert.match(en,/data-rx-studio-player/);
 assert.match(en,/data-studio-standalone="true"/);
 assert.match(en,/9 · True peak \(dBTP\)/);
 assert.match(en,/romeo-e-julieta-rx-studio\.json/);
 const mp3=page('raio-x/estudio/index.html');
 assert.match(mp3,/optgroup label="Classical and screen music"/);
 assert.match(mp3,/\["Classical and screen music","Clássica e para imagem"\]/);
 assert.match(mp3,/\["True peak \(dBTP\)","Pico real \(dBTP\)"\]/);
 assert.match(mp3,/optgroup\[label\], \[aria-label\]/);
});

test('the English edition syncs only after the standalone player duration matches',async()=>{
 const pcm=Array.from({length:15},(_,index)=>[index===5?239:220,219,232,10,90,127,150]).flat();
 const data={version:1,fps:5,duration:3,frames:Buffer.from(pcm).toString('base64')};
 const frame={};
 const events={READY:'ready',PLAY:'play',PLAY_PROGRESS:'progress',SEEK:'seek',FINISH:'finish'};
 const callbacks=new Map();
 let duration=6000,paint;
 const widget=element=>{
  assert.equal(element,frame);
  return {bind:(event,handler)=>callbacks.set(event,handler),getDuration:report=>report(duration),getPosition:report=>report(1010)};
 };
 widget.Events=events;
 const reports=Array.from({length:3},()=>({style:{}}));
 const cards=Array.from({length:3},()=>({getBoundingClientRect:()=>({width:0,height:0})}));
 const pane={dataset:{rxStudio:'/assets/test-rx-studio.json',studioStandalone:'true'},querySelector:()=>({}),querySelectorAll:s=>s==='canvas'?cards:s==='output'?reports:[]};
 const context={URL,URLSearchParams,atob,location:new URL('https://www.studiosb6l.com/en/works/romeo-and-juliet/'),window:{SC:{Widget:widget},addEventListener(){}},
  document:{documentElement:{lang:'en'},querySelector:s=>s==='[data-rx-studio]'?pane:frame,querySelectorAll:()=>[],getElementById:()=>({dataset:{},addEventListener(){}})},
  fetch:async()=>({ok:true,json:async()=>data}),requestAnimationFrame:cb=>{paint=cb;return 1;}};
 runInNewContext(script,context);
 runInNewContext(page('assets/rx-true-peak.js'),context);
 runInNewContext(page('assets/rx-studio.js'),context);
 await new Promise(resolve=>setImmediate(resolve));
 callbacks.get('ready')();
 assert.equal(pane.dataset.studioLinked,undefined);
 duration=3000;
 callbacks.get('play')();
 paint();
 assert.equal(pane.dataset.studioLinked,'true');
 assert.match(reports[0].textContent,/Current · L -0.25/);
 assert.match(reports[0].textContent,/Max so far/);
 assert.match(reports[2].textContent,/Correlation/);
});
