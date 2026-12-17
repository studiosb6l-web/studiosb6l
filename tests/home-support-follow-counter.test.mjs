import test from 'node:test';
import assert from 'node:assert/strict';
import {publicCounterPosition,localCounterWords} from '../assets/home-public-counter.mjs';
test('the counter follows the robot without changing its position or opening support',()=>{
 for(const [w,h,s] of [[390,760,1],[1440,2700,.27],[1024,768,1],[375,500,1]]){
  const rect=Object.freeze({left:10/s,bottom:120/s,height:64/s});
  const view={width:w,height:h,left:0,top:0,scale:s};
  const p=publicCounterPosition(rect,view,false);
  assert.deepEqual(p,{left:rect.left,top:rect.bottom+5/s,scale:1/s});
  assert.equal(publicCounterPosition(rect,view,true),null);
  assert.equal(publicCounterPosition(rect,view,false,()=>true),null);
  assert.equal(publicCounterPosition(rect,{...view,height:100},false),null);
 }
});
test('all ten site languages label the counter',()=>{
 for(const locale of ['pt','es','en','fr','de','ja','zh','ar','ru','uk'])assert.ok(localCounterWords(locale).every(Boolean));
 assert.deepEqual(localCounterWords('pt-PT'),['Contador Visitas','Referência inicial; contagem por ativar']);
});
