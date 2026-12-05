import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync as file,readdirSync as dir} from 'node:fs';
const src = file('assets/rx-chart-zoom.js','utf8');

class Element {
 constructor(tag,txt=''){
  this.tagName=tag.toUpperCase(); this.textContent=txt;
  this.events={};this.attributes={};this.children=[]; this.isConnected=true;
 }
 append(...children){this.children.push(...children);}
 before(el){this.inserted=el;}
 replaceChildren(...children){this.children=children;}
 setAttribute(name,value){this.attributes[name]=value;}
 removeAttribute(name){delete this.attributes[name];}
 getAttribute(name){return this.attributes[name];}
 closest(){return null;}
 addEventListener(name,fn){this.events[name]=fn;}
 focus(){this.focused=true;}
 querySelectorAll(){return [];}
 cloneNode(){return new Element(this.tagName,this.textContent);}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close();}
}

function fixture() {
 const canvas=new Element('canvas');canvas.width=280;canvas.height=120;
 const svg=new Element('svg');
 const headings=['3 · Pico real (dBTP)','4 · Espectro de frequências'].map(s=>new Element('h3',s));
 const outputs=[new Element('output','Atual · -1 dBTP'),new Element('output','')];
 const nodes=[canvas,svg].map((c,i)=>({
  querySelector:q=>q==='h3'?headings[i]:c,
  querySelectorAll:()=>[outputs[i]]
 }));
 const body=new Element('body');
 let mount,id=0,painted=[],cancelled=[];
 const callbacks=new Map();
 const ctx={document:{body,documentElement:{lang:'pt-PT'},
  querySelector:()=>null,getElementById:()=>({querySelectorAll:()=>nodes}),
  addEventListener:(_,fn)=>{mount=fn;},
  createElement:tag=>{
   const el=new Element(tag);
   if(tag==='canvas')el.getContext=()=>({clearRect(){},drawImage(source){painted.push(source);}});
   return el;
  }},
  HTMLDialogElement:Element,performance:{now:()=>1},
  requestAnimationFrame:cb=>{callbacks.set(++id,cb);return id;},
  cancelAnimationFrame:n=>{cancelled.push(n);callbacks.delete(n);}};
 runInNewContext(src,ctx);mount();
 const [dialog]=body.children;
 const [header,surface,status]=dialog.children;
 return {canvas,svg,dialog,status,surface,dismiss:header.children[1],outputs,
  buttons:headings.map(h=>h.inserted.children[1]),callbacks,painted,cancelled};
}

test('canvas zoom mirrors live changes, closes, and returns focus without moving the original',()=>{
 const f=fixture();assert.equal(f.buttons[0].textContent,'Ampliar');
 f.buttons[0].events.click();
 assert.equal(f.dialog.open,true);
 assert.equal(f.dismiss.focused,true);
 assert.equal(f.status.textContent,'Atual · -1 dBTP');
 assert.equal(f.painted[0],f.canvas);
 assert.notEqual(f.surface.children[0],f.canvas);
 f.outputs[0].textContent='Atual · -6 dBTP';
 f.callbacks.get(1)(80);
 assert.equal(f.status.textContent,'Atual · -6 dBTP');
 f.dismiss.events.click();
 assert.equal(f.dialog.open,false);
 assert.equal(f.buttons[0].focused,true);
 assert.deepEqual(f.cancelled,[2]);
});

test('idle vector charts can be enlarged without unlocking any feature',()=>{
 const f=fixture();f.buttons[1].events.click();
 assert.equal(f.surface.children[0].tagName,'SVG');
 assert.notEqual(f.surface.children[0],f.svg);
 assert.equal(f.painted.length,0);
 assert.equal(f.status.textContent,'');
});

test('the catalogue works and the personal panel load the zoom, and Label retains its existing zoom',()=>{
 const pages=dir('assets').filter(x=>x.endsWith('-rx-studio.json')).map(x=>'obras/'+x.replace(/-rx-studio\.json$/,'')+'/index.html');
 for(const p of [...pages,'en/works/romeo-and-juliet/index.html','raio-x/estudio/index.html']){
  const html=file(p,'utf8');
  assert.match(html,/rx-chart-zoom\.js\?v=1/);
  assert.match(html,/rx-chart-zoom\.css\?v=1/);
 }
 assert.match(file('raio-x/estudio/index.html','utf8'),/data-peak-file[^>]*disabled/);
 const label=file('label/index.html','utf8');
 assert.equal((label.match(/class="ctrl-expand"/g)||[]).length,11);
 assert.match(label,/<dialog[^>]+ctrl-dialog/);
});
