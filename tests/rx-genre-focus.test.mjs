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
