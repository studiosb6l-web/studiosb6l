import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectFeatured,buildFeaturedRotation} from '../assets/newsletter-featured.mjs';

const now=Date.parse('2026-12-03T18:00Z');
const base={id:'official-verified-listing',title:'Vocalistas',city:'Orlando',country:'Estados Unidos',countryCode:'US',source:'Disney Live Entertainment',sourceUrl:'https://www.disneycareers.com/en/auditions',verified:true,expiresAt:'2026-12-11T23:00Z'};
const feed=(...items)=>({enabled:true,items});
test('only Disney, Warner and confirmed Hollywood-area opportunities are featured',()=>{
 const rows=selectFeatured(feed(
  base,
  {...base,id:'official-warner-listing',source:'Warner Bros. Discovery',sourceUrl:'https://careers.wbd.com/jobs',city:'Madrid',country:'Espanha',countryCode:'ES'},
  {...base,id:'official-hollywood-listing',source:'Actual production',sourceUrl:'https://studio.example/jobs',city:'Los Angeles'},
  {...base,id:'official-australian-listing',source:'Orchestra',sourceUrl:'https://orchestra.example/jobs',city:'Perth',country:'Austrália',countryCode:'AU'},
  {...base,id:'official-orlando-hollywood',source:'Some Hollywood listing',sourceUrl:'https://unrelated.example/jobs'}
 ),now);
 assert.deepEqual(rows.map(x=>x.brand),['Disney','Warner','Hollywood']);
 assert.equal(rows[0].city,'Orlando');
});
test('expired, unverified, misleading hosts and malformed or duplicate IDs cannot fill the panel',()=>{
 const other={...base,id:'official-evading-source'};
 const rows=selectFeatured(feed(base,base,{...other,verified:false},{...other,expiresAt:'2026-12-01T10:00Z'},
 {...other,sourceUrl:'https://www.disneycareers.com.unrelated.example/jobs'},
 {...other,id:'official-hostile?id=any'},{...other,sourceUrl:'http://www.disneycareers.com/jobs'},
 {...other,sourceUrl:'https://name@www.disneycareers.com/jobs'}
 ),now);
 assert.deepEqual(rows.map(x=>x.id),[base.id]);
 assert.deepEqual(selectFeatured({enabled:false,items:[base]},now),[]);
});
test('the newsletter appears once near the end and the separate panel stays hidden until verified data loads',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.match(html,/<div class="b6l-featured-row">\s*<aside class="b6l-featured">\s*<section[^>]*data-featured-opportunities hidden/);
 assert.equal((html.match(/id="newsletter-entry"/g)||[]).length,1);
 assert.ok(html.indexOf('id="newsletter-entry"')>html.indexOf('id="b6l-education"'));
 assert.match(html,/src="\/assets\/newsletter-featured\.mjs\?v=locale-parity-1"/);
 assert.match(html,/newsletter-featured\.css/);
});

test('the same window alternates brands, even when one brand has several offers',()=>{
 const rows=selectFeatured(feed(
  {...base,id:'official-disney-one'},
  {...base,id:'official-disney-two'},
  {...base,id:'official-disney-three'},
  {...base,id:'official-warner-one',source:'Warner Bros. Discovery',sourceUrl:'https://careers.wbd.com/jobs'},
  {...base,id:'official-hollywood-one',source:'Actual production',sourceUrl:'https://studio.example/jobs',city:'Los Angeles'}
 ),now);
 const slides=buildFeaturedRotation(rows);
 assert.deepEqual(slides.map(x=>x.brand),['Disney','Warner','Hollywood','Disney','Warner','Hollywood','Disney','Warner','Hollywood']);
 assert.deepEqual(new Set(slides.map(x=>x.id)),new Set(rows.map(x=>x.id)));
});
test('missing categories are skipped; a lone listing is never duplicated',()=>{
 const d={id:'a',brand:'Disney'}, h={id:'b',brand:'Hollywood'};
 assert.deepEqual(buildFeaturedRotation([d]),[d]);
 assert.deepEqual(buildFeaturedRotation([]),[]);
 assert.deepEqual(buildFeaturedRotation([h,d]),[d,h]);
 assert.deepEqual(buildFeaturedRotation([d,{id:'x',brand:'Other'}]),[d]);
});
test('the newsletter window automatically advances every five seconds and ignores touch hover',async()=>{
 const {runInNewContext}=await import('node:vm');
 const elements=new Map(),callbacks=new Map();
 const make=()=>({addEventListener(){},hidden:true,textContent:''});
 for(const name of ['heading','brand','title','where','deadline','link','controls','previous','next','pause'])elements.set(name,make());
 const windowEvents=new Map();
 const root={querySelector:s=>elements.get(s.slice(14,-1)),contains:()=>false,addEventListener:(event,fn)=>windowEvents.set(event,fn),hidden:true};
 const rows=feed(
  base,{...base,id:'official-disney-two'},
  {...base,id:'official-warner-one',source:'Warner Bros. Discovery',sourceUrl:'https://careers.wbd.com/jobs'},
  {...base,id:'official-hollywood-one',source:'Actual production',sourceUrl:'https://studio.example/jobs',city:'Los Angeles'}
 );
 const src=readFileSync(new URL('../assets/newsletter-featured.mjs',import.meta.url),'utf8').replaceAll('export function ', 'function ');
 class FixedDate extends Date{static now(){return now;}}
 runInNewContext(src,{
  Date:FixedDate,URL,location:{origin:'https://www.studiosb6l.com'},
  document:{querySelector:()=>root,documentElement:{lang:'pt'},hidden:false},MutationObserver:class{observe(){}},
  fetch:async()=>({ok:true,json:async()=>rows}),
  window:{setInterval:(fn,delay)=>callbacks.set(delay,fn),matchMedia:()=>({matches:false,addEventListener(){}})}
 });
 await new Promise(resolve=>setImmediate(resolve));
 const brand=()=>elements.get('brand').textContent;
 assert.equal(root.hidden,false);
 assert.equal(brand(),'Disney');
 assert.deepEqual([...callbacks.keys()].sort((a,b)=>a-b),[5000,300000]);
 windowEvents.get('pointerenter')({pointerType:'touch'});
 for(const expected of ['Warner','Hollywood','Disney','Warner','Hollywood','Disney']){
  callbacks.get(5000)();
  assert.equal(brand(),expected);
  assert.equal(new URL(elements.get('link').href).pathname,'/conta/');
  assert.equal(new URL(elements.get('link').href).searchParams.get('plan'),'PRO');
 }
 windowEvents.get('pointerenter')({pointerType:'mouse'});
 callbacks.get(5000)();
 assert.equal(brand(),'Disney');
 windowEvents.get('pointerleave')({pointerType:'mouse'});
 callbacks.get(5000)();
 assert.equal(brand(),'Warner');
});
test('Universal, FOX and BBC get their own slot only with matching official provenance',()=>{
 const rows=selectFeatured(feed(
  {...base,id:'official-universal-local',source:'Universal Studios Hollywood',sourceUrl:'https://jobs.universalparks.com/universal-studios-hollywood/',city:'Universal City'},
  {...base,id:'official-fox-los-angeles',source:'FOX Entertainment',sourceUrl:'https://www.foxcareers.com/Search/AllPositions',city:'Los Angeles'},
  {...base,id:'official-bbc-london',source:'BBC Studios',sourceUrl:'https://careers.bbc.co.uk/',city:'London',country:'Reino Unido',countryCode:'GB'},
  {...base,id:'official-false-bbc',source:'BBC Studios',sourceUrl:'https://careers.bbc.co.uk.example.net/',city:'London',country:'Reino Unido',countryCode:'GB'}
 ),now);
 assert.deepEqual(buildFeaturedRotation(rows).map(x=>x.brand),['Universal','FOX','BBC']);
});

test('festival displays only on founder pages and links to the official events',()=>{
 for (const name of ['index.html','catalogue.html','ru.html','uk.html']){
  const html=readFileSync(new URL('../'+name,import.meta.url),'utf8');
  assert.doesNotMatch(html,/Bristol Independent Film Festival|Capri Special Contest|class="b6l-festivals"/);
 }
 for (const prefix of ['', 'pt/','es/','fr/','de/','ja/','zh/','ar/','ru/','uk/']){
  const html=readFileSync(new URL('../'+prefix+'benvindo-da-silva/index.html',import.meta.url),'utf8');
  const block=html.match(/<section class="story founder-festivals"[\s\S]*?<\/section>/)?.[0];
  assert.ok(block,prefix);
  assert.equal((block.match(/class="festival-card"/g)||[]).length,4);
  assert.equal((block.match(/<time datetime=/g)||[]).length,8);
  for(const label of ['Barcelona Indie Awards','Capri Special Contest','Bristol Independent Film Festival','Best Experimental Short'])assert.ok(block.includes(label),label);
  assert.doesNotMatch(block,/official selection|award winner|tracking number|BIA14492|BIFF184|THBFF204891|receipt|[€$]/i);
  for(const [,src] of block.matchAll(/src="(\/assets\/founder-festivals\/[^"]+)"/g))assert.ok(readFileSync(new URL('..'+src,import.meta.url)).length>0,src);
 }
});
