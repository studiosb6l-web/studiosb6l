import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../oportunidades/index.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../assets/opportunities-organic.js',import.meta.url),'utf8');
const url='https://www.studiosb6l.com/oportunidades/';
function mount(navigator){
 const nodes={},handlers={},node=()=>({hidden:true,querySelector:()=>({}),focus(){this.focused=true;},select(){this.selected=true;},addEventListener(_,fn){handlers.share=fn;}});
 vm.runInNewContext(script,{document:{documentElement:{lang:'pt'},getElementById:id=>nodes[id]??(nodes[id]=node())},
  navigator,location:{search:'?lang=fr&invite=private'},URLSearchParams});
 return {nodes,click:handlers.share};
}
test('search metadata and a public no-card registration entry stay available without scripting',()=>{
 assert.match(html,/<meta name="robots" content="noindex,follow">/);
 assert.match(html,/Opportunities section removed/);
 assert.ok(html.includes('href="/?lang=pt"'));
 assert.doesNotMatch(html,/<form\b|opportunities-organic\.js/);
});
test('native voluntary share uses the canonical directory, never the incoming query',async()=>{
 let received;
 const {nodes,click}=mount({share:async v=>{received=v.url;}});
 assert.equal(received,undefined);
 assert.equal(nodes['opportunities-visitor'].href,'/conta/?tipo=visitor&lang=fr#registration-panel');
 await click();
 assert.equal(received,url);
});
test('cancel is respected; clipboard fallback is explicit and selectable',async()=>{
 let clipboard=0;
 const {click}=mount({share:async()=>{throw {name:'AbortError'};},clipboard:{writeText:async()=>clipboard++}});
 await click();assert.equal(clipboard,0);
 const fallback=mount({});await fallback.click();assert.equal(fallback.nodes['opportunities-share-url'].value,url);assert.equal(fallback.nodes['opportunities-share-url'].selected,true);
});
