import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {genreFocus} from '../raio-x/estudio/genre-focus.mjs';
test('every public style has valid readonly display settings and no measurement overrides',()=>{
 const html=readFileSync(new URL('../raio-x/estudio/index.html',import.meta.url),'utf8');
 const select=html.match(/<select id="rx-track-genre"[^>]*>(.*?)<\/select>/s)[1];
 const genres=[...select.matchAll(/<option value="([^"]+)">/g)].map(m=>m[1]);
 assert.equal(genres.length,24);
 assert.equal(new Set(genres).size,genres.length);
 for(const genre of genres){
  const focus=genreFocus(genre);
  assert.deepEqual(Object.keys(focus).sort(),['explanation','priority']);
  assert(Object.isFrozen(focus)&&Object.isFrozen(focus.priority));
  assert.equal(focus.priority.length,genre==='other'?0:3);
  assert.equal(new Set(focus.priority).size,focus.priority.length);
  assert(focus.priority.every(i=>Number.isSafeInteger(i)&&i>=0&&i<11));
 }
});
test('classical and electronic highlight different original measurements',()=>{
 assert.deepEqual(genreFocus('classical').priority,[5,9,10]);
 assert.deepEqual(genreFocus('electronic').priority,[3,7,8]);
 assert.deepEqual(genreFocus('invalid').priority,[]);
 assert.deepEqual(genreFocus('constructor').priority,[]);
});

test('English is the default and Portuguese never changes graph priority',()=>{
 for(const genre of ['classical','opera','electronic','ambient','rock','jazz','other']){
  const english=genreFocus(genre);
  const portuguese=genreFocus(genre,'pt-PT');
  assert.equal(english.priority,portuguese.priority);
  assert.notEqual(english.explanation,portuguese.explanation);
  assert.equal(genreFocus(genre,'invalid').explanation,english.explanation);
 }
});
test('public page retains the access gate and never imports the private focus module',()=>{
 const html=readFileSync(new URL('../raio-x/estudio/index.html',import.meta.url),'utf8');
 assert.match(html,/<html lang="en">/);
 assert.equal([...html.matchAll(/<optgroup label=/g)].length,4);
 for(const label of ["Classical and screen music","Pop and guitar music","Rhythm and electronic music","Jazz and traditional music"]) assert(html.includes('optgroup label="'+label+'"'));
 assert.match(html,/access-gate\.js/);
 assert.doesNotMatch(html,/genre-focus\.mjs|type=["']file["']/i);
});
