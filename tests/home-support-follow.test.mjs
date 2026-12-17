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
  fetch:async()=>({ok:true,json:async()=>({total:1297355})}), makeSupportRobot:()=>node(), Intl, Number});
 const paint=()=>{while(raf.length)raf.shift()();};
 return {host,toggle,counter,out,text,detail,scroll,doc,paint,vv,get floater(){return floater;}};
}
test('robot and adjacent chat retain positions through scroll and mobile zoom',async()=>{
 for(const [w,h,s] of [[390,760,1],[1440,2700,.27],[1024,768,1],[375,500,1]]){
  const u=simulate(w,h,s);
  await new Promise(resolve=>setImmediate(resolve));u.paint();
  u.vv.offsetTop=20;u.scroll.scroll();u.paint();
  u.floater.callbacks.click();u.paint();assert.ok(u.host.classes.has('b6l-support-anchored'));
  assert.equal(u.floater.attributes['aria-expanded'],'true');
  assert.ok(parseFloat(u.host.styles['--b6l-anchor-top'])>=20);
  u.floater.callbacks.click();u.paint();assert.ok(!u.host.classes.has('b6l-support-anchored'));
 }
});
