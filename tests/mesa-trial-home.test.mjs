import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {revealTrialHero,updateTrialHero} from '../assets/mesa-trial-home.mjs';
function fixture(){
 const ids=['b6l-mesa-trial-nav','b6l-mesa-trial-top','b6l-mesa-trial-action','b6l-mesa-trial-line'];
 const elems=Object.fromEntries(ids.map(i=>[i,{hidden:true,setAttribute(k,v){this[k]=v}}]));
 return {elems,doc:{getElementById:i=>elems[i],documentElement:{lang:'en'}}};
}
test('hero and menu are hidden by default and placed at the top',()=>{
 const h=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(h,/<nav class="header-shortcuts"[^>]*>\s*<a id="b6l-mesa-trial-nav"[^>]* hidden>/);
 assert.match(h,/<main>\s*<section id="b6l-mesa-trial-top"[^>]* hidden>/);
 assert.match(h,/Testar Grátis a Mesa \(Sem Cartão\)/);
});
test('only explicit positive public readiness reveals the two CTAs',async()=>{
 for(const r of [Response.json({available:false}),Response.json({available:'true'}),new Response(null,{status:503})]){
  const {elems,doc}=fixture();
  assert.equal(await revealTrialHero(doc,async()=>r,{search:'?lang=pt'}),false);
  assert.equal(elems['b6l-mesa-trial-top'].hidden,true);
  assert.equal(elems['b6l-mesa-trial-nav'].hidden,true);
 }
 const {elems,doc}=fixture();
 await revealTrialHero(doc,async(url,o)=>{
  assert.match(url,/\/api\/stems\/trial\/availability$/);
  assert.equal(o.credentials,'omit');
  return Response.json({available:true});
 },{search:'?lang=pt'});
 assert.equal(elems['b6l-mesa-trial-top'].hidden,false);
 assert.equal(elems['b6l-mesa-trial-nav'].hidden,false);
 assert.equal(elems['b6l-mesa-trial-action'].href,'/conta/?tipo=visitor&flow=stems_trial&lang=pt#registration-panel');
 assert.equal(elems['b6l-mesa-trial-nav'].textContent,'Testar Grátis');
 updateTrialHero(doc,'en');assert.equal(elems['b6l-mesa-trial-nav'].textContent,'Free trial');
});
