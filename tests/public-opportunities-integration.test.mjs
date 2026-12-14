import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const preview=readFileSync(new URL('../opportunities-preview.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../oportunidades/index.html',import.meta.url),'utf8');
const classifieds=html.match(/<script>([\s\S]*?)<\/script>/)[1];
test('both browser scripts parse',()=>{new vm.Script(preview);new vm.Script(classifieds)});
const good={id:'fixture',title:'Test fixture',country:'PT',source:'Fixture',description:'Fixture only',approved:true,verified:true,expiresAt:'2099-01-01'};
test('classified validation rejects unverified and expired entries',()=>{
 const context=vm.createContext({});
 vm.runInContext(classifieds.slice(0,classifieds.indexOf('function renderClassifieds')),context);
 assert.equal(context.validClassified(good),true);
 for(const patch of [{verified:false},{approved:false},{expiresAt:'invalid'},{expiresAt:'2000-01-01'},{source:''}])assert.equal(context.validClassified({...good,...patch}),false);
});
function harness(items,direct=[],now=Date.now(),inline=false){
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.classList={add(){}};}append(...nodes){for(const n of nodes){n.parent=this;n.isConnected=true;this.children.push(n);}}setAttribute(){}addEventListener(name,fn){this[name]=fn;} matches(){return true;} contains(node){return this===node||this.children.some(child=>child.contains(node));} getBoundingClientRect(){return {top:0,bottom:400};}remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}get firstElementChild(){return this.children[0];}replaceChildren(){this.children=[];}}
 const body=new Node('body'),head=new Node('head'),timers=[];const mount=inline?new Node('div'):null;if(mount)body.append(mount);const document={head,body,hidden:false,documentElement:{lang:'pt'},getElementById:id=>id==='b6l-opportunity-inline'?mount:null,createElement:t=>new Node(t)};
 let serial=0;const pending=new Map();const advance=()=>{const item=pending.entries().next().value;assert.ok(item,'scheduled timeout');pending.delete(item[0]);item[1].fn();return item[1].ms;};
 const context=vm.createContext({document,window:{screen:{width:393,height:873},innerHeight:900,matchMedia:q=>({matches:q==='(pointer:coarse)',addEventListener(){}})},AbortSignal,Date:class extends Date{static now(){return now;}},setTimeout:(fn,ms)=>{const id=++serial;pending.set(id,{fn,ms});return id;},clearTimeout:id=>pending.delete(id),MutationObserver:class{observe(){}},setInterval:(fn,ms)=>timers.push({fn,ms}),fetch:async path=>({ok:true,json:async()=>path.startsWith('https://')?{success:true,items:direct}:{enabled:true,items,opportunities:[]}})});return {context,body,mount,timers,advance};
}
test('homepage hides invalid feed, and continues polling for future verified opportunities',async()=>{const h=harness([{...good,verified:false}]);await vm.runInContext(preview,h.context);assert.equal(h.body.children.length,0);assert.ok(h.timers.some(t=>t.ms===300000));});
test('public alerts rotate, never exceed three cards and show real city with PRO CTA',async()=>{const h=harness(Array.from({length:5},(_,i)=>({...good,id:'role-'+i,city:'Lisboa',title:'Músico '+i})));await vm.runInContext(preview,h.context);const panel=h.body.children[0],stack=panel.children[1];assert.equal(stack.children.length,0);assert.equal(h.advance(),1000);assert.equal(stack.children.length,1);assert.equal(h.advance(),3000);assert.equal(h.advance(),3000);assert.equal(stack.children.length,3);const first=stack.children[0].dataset.id;h.advance();assert.equal(h.advance(),250);assert.ok(!stack.children.some(c=>c.dataset.id===first));for(let i=0;i<12;i++){h.advance();assert.ok(stack.children.length<=3);assert.equal(new Set(stack.children.map(c=>c.dataset.id)).size,stack.children.length);}const card=stack.children[0];assert.ok(card.children.some(c=>c.textContent==='Lisboa · 🇵🇹 PT'));assert.ok(card.children.some(c=>c.tag==='a'&&/plan=PRO/.test(c.href||'')));});

test('direct request alerts show role, actual offer, compensation and the PRO CTA instead of a detail link',async()=>{const row={...good,id:'direct:12345678-1234-4234-8234-123456789abc',role:'Tenor',title:'Procuro tenor para composição original',city:'Lisboa',paymentType:'unpaid'};const h=harness([],[row]);await vm.runInContext(preview,h.context);h.advance();const card=h.body.children[0].children[1].children[0];for(const text of ['Tenor',row.title,'Lisboa · 🇵🇹 PT','Colaboração gratuita'])assert.ok(card.children.some(c=>c.textContent===text));assert.ok(card.children.some(c=>c.tag==='a'&&c.href?.startsWith('/conta/?plan=PRO')));});

test('country rotation reaches every available country before the dominant source repeats, and exhausts offers before reuse',async()=>{
 const rows=Array.from({length:6},(_,i)=>({...good,id:'se-'+i,country:'Suécia',countryCode:'SE'}));
 rows.push(...['PT','FR','US'].map(country=>({...good,id:country,country,countryCode:country})));
 const h=harness(rows);await vm.runInContext(preview,h.context);
 const stack=h.body.children[0].children[1],observed=new Set(),history=[];
 for(let tick=0;history.length<18&&tick<150;tick++){
  h.advance();
  for(const card of stack.children)if(!observed.has(card)){observed.add(card);history.push(card.dataset.id);}
  assert.ok(stack.children.length<=3);assert.equal(new Set(stack.children.map(c=>c.dataset.id)).size,stack.children.length);
 }
 assert.equal(history.length,18);
 assert.deepEqual(history.slice(0,4),['se-0','PT','FR','US']);
 for(const cycle of [history.slice(0,9),history.slice(9,18)])assert.equal(new Set(cycle).size,9);
});
test('refresh preserves the unseen cycle, including when only one country has offers',async()=>{
 const rows=Array.from({length:9},(_,i)=>({...good,id:'same-country-'+i}));
 const h=harness(rows);await vm.runInContext(preview,h.context);
 const stack=h.body.children[0].children[1],observed=new Set(),history=[];
 for(let tick=0;history.length<9&&tick<100;tick++){
  h.advance();for(const card of stack.children)if(!observed.has(card)){observed.add(card);history.push(card.dataset.id);}
  if(history.length===4){h.timers.find(t=>t.ms===300000).fn();await new Promise(setImmediate);}
 }
 assert.equal(history.length,9);assert.equal(new Set(history).size,9);
});

test('country flags keep readable names and do not invent flags for invalid region codes',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(preview.slice(preview.indexOf('const flagRegions='),preview.indexOf('const words=')),ctx);
 assert.equal(ctx.countryLabel({country:'Brasil',countryCode:'BR'}),'🇧🇷 Brasil');
 assert.equal(ctx.countryLabel({country:'Hong Kong',countryCode:'HK'}),'🇭🇰 Hong Kong');
 assert.equal(ctx.countryLabel({country:'Portugal',countryCode:'pt'}),'🇵🇹 Portugal');
 assert.equal(ctx.countryLabel({country:'Local não confirmado',countryCode:'ZZ'}),'Local não confirmado');
 assert.equal(ctx.countryLabel({country:'Brasil',countryCode:'BR<script>'}),'Brasil');
});
test('verified international snapshot rotates all eight available countries and links only to PRO',async()=>{
 const feed=JSON.parse(readFileSync(new URL('../data/music-opportunities.json',import.meta.url),'utf8'));
 const h=harness(feed.items,[],Date.parse(feed.updatedAt));await vm.runInContext(preview,h.context);
 const stack=h.body.children[0].children[1],observed=new Set(),countries=[];
 for(let tick=0;countries.length<8&&tick<100;tick++){
  h.advance();for(const card of stack.children)if(!observed.has(card)){
   observed.add(card);const row=feed.items.find(r=>r.id===card.dataset.id);countries.push(row.countryCode);
   assert.ok(card.children.some(c=>c.textContent?.includes(row.country)));
   assert.deepEqual(card.children.filter(c=>c.tag==='a').map(c=>c.href),['/conta/?plan=PRO&period=monthly&lang=pt#registration-panel']);
  }
 }
 assert.equal(new Set(countries).size,8);
});

test('home features the nearest active choir and only links to public previews', async()=>{
 const now=Date.parse('2026-12-11T16:45:00Z');
 const h=harness([],[],now);
 const card=(title,location,expires)=>({dataset:{expires},querySelector:k=>k==='[data-opportunity-detail]'?{getAttribute:()=>title==='Coro de Ópera'?'/oportunidades/ofertas/curadoria-gothenburg/':'https://example.test/never-copy'}:{textContent:k==='.location'?location:title},href:'https://example.test/never-copy'});
 h.context.DOMParser=class{parseFromString(){return {querySelectorAll:()=>[
  {id:'voice',querySelectorAll:()=>[card('Coro expirado','🇫🇷 Paris','2026-12-10'),card('Coro de Ópera','🇸🇪 Gotemburgo','2026-12-13'),card('Cantor pop','🇪🇸 Barcelona','2027-01-20')]},
  {id:'cruise',querySelectorAll:()=>[card('Trompetista','🌐 A bordo','2026-12-27')]}]};}};
 const fetchLegacy=h.context.fetch;
 h.context.fetch=async path=>path==='/oportunidades/musica/pt/'?{ok:true,text:async()=>''}:fetchLegacy(path);
 await vm.runInContext(preview,h.context);
 const panel=h.body.children[0],feature=panel.children[2];
 assert.match(feature.textContent,/Coro em destaque.+Gotemburgo/);
 assert.equal(feature.href,'/oportunidades/ofertas/curadoria-gothenburg/');
 h.advance();h.advance();h.advance();
 const cards=panel.children[1].children;
 assert.equal(cards.length,3);
 assert.ok(cards.flatMap(c=>c.children).some(c=>c.textContent==='Trompetista'));
 for(const link of cards.flatMap(c=>c.children).filter(c=>c.tag==='a'))assert.match(link.href,/^\/oportunidades\/(?:musica\/pt\/#|ofertas\/[a-z0-9-]+\/$)/);
});

test('inline alerts rotate on a wide-layout touchscreen, even after tapping Pause/Resume',async()=>{
 const rows=Array.from({length:3},(_,i)=>({...good,id:'touch-'+i,country:['PT','ES','FR'][i]}));
 const h=harness(rows,[],Date.now(),true);
 await vm.runInContext(preview,h.context);
 const [pause,stack]=h.mount.children[0].children;
 h.advance(); assert.deepEqual(stack.children.map(c=>c.dataset.id),['touch-0']);
 h.advance(); assert.deepEqual(stack.children.map(c=>c.dataset.id),['touch-1']);
 h.context.document.activeElement=pause;
 pause.click(); assert.equal(stack.hidden,true);
 h.advance(); assert.deepEqual(stack.children.map(c=>c.dataset.id),['touch-1']);
 pause.click(); assert.equal(stack.hidden,false);
 assert.equal(h.advance(),1000); assert.deepEqual(stack.children.map(c=>c.dataset.id),['touch-2']);
 h.context.document.activeElement=stack.children[0].children.find(node=>node.tag==='a');
 h.advance(); assert.deepEqual(stack.children.map(c=>c.dataset.id),['touch-2']);
});
