import test from 'node:test';
import assert from 'node:assert/strict';
import {updateInterestWeight,editorialRelevance} from '../cloudflare/interest-learning.mjs';
test('learning requires explicit consent',()=>{
 assert.equal(updateInterestWeight(0,'relevant',false),null);
 assert.equal(editorialRelevance(0.5,[1],false),0.5);
});
test('positive and negative feedback adjust editorial relevance',()=>{
 assert.ok(updateInterestWeight(0,'relevant',true)>0);
 assert.ok(updateInterestWeight(0,'irrelevant',true)<0);
 assert.ok(editorialRelevance(0.5,[1],true)>0.5);
 assert.ok(editorialRelevance(0.5,[-1],true)<0.5);
});
test('repeated feedback remains bounded',()=>{
 for(const feedback of ['relevant','irrelevant']){
  let weight=0;
  for(let i=0;i<1000;i++)weight=updateInterestWeight(weight,feedback,true);
  assert.ok(weight>=-1&&weight<=1);
 }
 assert.equal(editorialRelevance(1,[1],true),1);
 assert.equal(editorialRelevance(0,[-1],true),0);
});
test('invalid feedback and nonfinite scores are rejected',()=>{
 assert.equal(updateInterestWeight(0,'click',true),null);
 assert.equal(editorialRelevance(NaN,[1],true),null);
 assert.equal(editorialRelevance(0.5,[NaN,Infinity],true),0.5);
});
