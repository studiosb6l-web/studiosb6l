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
function harness(items,direct=[]){
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.classList={add(){}};}append(...nodes){for(const n of nodes){n.parent=this;n.isConnected=true;this.children.push(n);}}setAttribute(){}addEventListener(){}remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}get firstElementChild(){return this.children[0];}replaceChildren(){this.children=[];}}
 const body=new Node('body'),head=new Node('head'),timers=[];const document={head,body,hidden:false,documentElement:{lang:'pt'},getElementById:()=>null,createElement:t=>new Node(t)};
 let serial=0;const pending=new Map();const advance=()=>{const item=pending.entries().next().value;assert.ok(item,'scheduled timeout');pending.delete(item[0]);item[1].fn();return item[1].ms;};
 const context=vm.createContext({document,AbortSignal,Date,setTimeout:(fn,ms)=>{const id=++serial;pending.set(id,{fn,ms});return id;},clearTimeout:id=>pending.delete(id),MutationObserver:class{observe(){}},setInterval:(fn,ms)=>timers.push({fn,ms}),fetch:async path=>({ok:true,json:async()=>path.startsWith('https://')?{success:true,items:direct}:{enabled:true,items,opportunities:[]}})});return {context,body,timers,advance};
}
test('homepage hides invalid feed, and continues polling for future verified opportunities',async()=>{const h=harness([{...good,verified:false}]);await vm.runInContext(preview,h.context);assert.equal(h.body.children.length,0);assert.ok(h.timers.some(t=>t.ms===300000));});
test('public alerts rotate, never exceed three cards and show real city with registration CTA',async()=>{const h=harness(Array.from({length:5},(_,i)=>({...good,id:'role-'+i,city:'Lisboa',title:'Músico '+i})));await vm.runInContext(preview,h.context);const panel=h.body.children[0],stack=panel.children[1];assert.equal(stack.children.length,0);assert.equal(h.advance(),1000);assert.equal(stack.children.length,1);assert.equal(h.advance(),3000);assert.equal(h.advance(),3000);assert.equal(stack.children.length,3);const first=stack.children[0].dataset.id;h.advance();assert.equal(h.advance(),250);assert.ok(!stack.children.some(c=>c.dataset.id===first));for(let i=0;i<12;i++){h.advance();assert.ok(stack.children.length<=3);assert.equal(new Set(stack.children.map(c=>c.dataset.id)).size,stack.children.length);}const card=stack.children[0];assert.ok(card.children.some(c=>c.textContent==='Lisboa · PT'));assert.ok(card.children.some(c=>c.tag==='a'&&/tipo=visitor/.test(c.href||'')));});

test('direct request alerts show role, actual offer, compensation and an internal detail link',async()=>{const row={...good,id:'direct:12345678-1234-4234-8234-123456789abc',role:'Tenor',title:'Procuro tenor para composição original',city:'Lisboa',paymentType:'unpaid'};const h=harness([],[row]);await vm.runInContext(preview,h.context);h.advance();const card=h.body.children[0].children[1].children[0];for(const text of ['Tenor',row.title,'Lisboa · PT','Colaboração gratuita'])assert.ok(card.children.some(c=>c.textContent===text));assert.ok(card.children.some(c=>c.tag==='a'&&c.href?.startsWith('/oportunidades/ver/?id=direct')));});
