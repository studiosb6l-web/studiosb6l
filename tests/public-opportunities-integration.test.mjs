import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('retired opportunities cannot collect data or reopen applications',()=>{
 for(const path of ['oportunidades/index.html','oportunidades/pt/index.html','oportunidades/ofertas/index.html']){
  const html=read(path);
  assert.match(html,/<meta name="robots" content="noindex,follow">/);
  assert.doesNotMatch(html,/<form\b|<script\b|mailto:/i);
 }
});
test('cached opportunity preview removes its old mount without network access',()=>{
 const removed=[];
 runInNewContext(read('opportunities-preview.js'),{
  document:{getElementById:id=>({remove:()=>removed.push(id)})},
  fetch:()=>{throw Error('retired preview must not fetch');}
 });
 assert.deepEqual(removed,['b6l-opportunity-alerts']);
 assert.doesNotMatch(read('opportunities-preview.js'),/fetch\(|sendBeacon|XMLHttpRequest/);
});
