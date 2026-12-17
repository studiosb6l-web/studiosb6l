import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/home-support-follow.mjs',import.meta.url),'utf8').replace(/^import .*\n/,'');
function simulate(width,height,scale=1,lang='pt'){
 const observers=[],scroll={},raf=[];
 const node=()=>{const attributes={},callbacks={},styles={},classes=new Set();return {
   hidden:false,attributes,callbacks,styles,classes,lang,
   style:{setProperty:(name,value)=>{styles[name]=value;}},
   setAttribute:(name,value)=>{attributes[name]=value;},
   getAttribute:name=>attributes[name],
   classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),toggle:(n,on)=>on?classes.add(n):classes.delete(n)},
   append(){},contains(){return false;},focus(){},addEventListener:(name,fn)=>{callbacks[name]=fn;}
 };};
 const host=node(),toggle=node(),counter=node(),out=node(),text=node(),detail=node();
 toggle.textContent='Contact support';toggle.attributes['aria-expanded']='false';
 toggle.click=()=>{toggle.attributes['aria-expanded']=String(toggle.attributes['aria-expanded']==='false');};
 host.querySelector=()=>toggle;
 counter.querySelector=s=>s==='output'?out:s==='.b6l-count-label'?text:detail;
 let floater;
 const vv={width,height,scale,offsetTop:0,offsetLeft:0,addEventListener:(name,fn)=>{scroll[name]=fn;}};
 const doc={documentElement:{lang},getElementById:id=>id==='b6l-support-robot'?host:counter,
  createElement:()=>node(),body:{append(el){floater=el;}},querySelector:()=>null,elementsFromPoint:()=>[],addEventListener(){}};
 vm.runInNewContext(source,{window:{visualViewport:vv,addEventListener(){}},innerWidth:width,innerHeight:height,
  document:doc,requestAnimationFrame:fn=>{raf.push(fn);return raf.length;},addEventListener(){},
  MutationObserver:class{constructor(fn){observers.push(fn);}observe(){}},
  fetch:async()=>({ok:true,json:async()=>({total:11297355})}), makeSupportRobot:()=>node(), Intl, Number});
 const paint=()=>{while(raf.length)raf.shift()();};
 return {host,toggle,counter,out,text,detail,scroll,doc,paint,vv,get floater(){return floater;}};
}
test('robot, translated counter and adjacent chat retain positions through scroll and mobile zoom',async()=>{
 for(const [w,h,s] of [[390,760,1],[1440,2700,.27],[1024,768,1],[375,500,1]]){
  const u=simulate(w,h,s);
  await new Promise(resolve=>setImmediate(resolve));u.paint();
  assert.equal(u.floater.hidden,false);assert.equal(u.counter.hidden,false);
  assert.equal(u.text.textContent,'Contador');assert.equal(u.detail.textContent,'Base + atividade: início e catálogo');
  assert.equal(u.floater.style.left,u.counter.style.left);
  assert.ok(Math.abs(parseFloat(u.counter.style.top)-parseFloat(u.floater.style.top)-69/s)<1e-8);
  u.vv.offsetTop=20;u.scroll.scroll();u.paint();
  assert.ok(Math.abs(parseFloat(u.counter.style.top)-parseFloat(u.floater.style.top)-69/s)<1e-8);
  u.floater.callbacks.click();u.paint();assert.ok(u.host.classes.has('b6l-support-anchored'));
  assert.equal(u.floater.attributes['aria-expanded'],'true');
  assert.ok(parseFloat(u.host.styles['--b6l-anchor-top'])>=20);
  assert.equal(u.counter.hidden,true);
  u.floater.callbacks.click();u.paint();assert.ok(!u.host.classes.has('b6l-support-anchored'));
  assert.equal(u.counter.hidden,false);
 }
});
test('all ten site languages label the counter',async()=>{
 const labels={pt:'Contador',es:'Contador',en:'Counter',fr:'Compteur',de:'Zähler',ja:'カウンター',zh:'计数器',ar:'العدّاد',ru:'Счётчик',uk:'Лічильник'};
 const u=simulate(390,760);
 await new Promise(resolve=>setImmediate(resolve));u.paint();
 for(const [lang,label] of Object.entries(labels)){
  u.doc.documentElement.lang=lang;u.scroll.scroll();u.paint();assert.equal(u.text.textContent,label);
 }
});
