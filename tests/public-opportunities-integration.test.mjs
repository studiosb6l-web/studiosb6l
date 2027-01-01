import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('legacy public opportunity alerts only remove the old panel, without network or new UI',()=>{
  const script=read('opportunities-preview.js');
  const removed=[];
  const document={
    getElementById(id){assert.equal(id,'b6l-opportunity-alerts');return {remove(){removed.push(id)}}},
    createElement(){throw Error('retired alerts must not create UI')}
  };
  vm.runInNewContext(script,{document,fetch(){throw Error('retired alerts must not fetch')}});
  assert.deepEqual(removed,['b6l-opportunity-alerts']);
  vm.runInNewContext(script,{document:{getElementById(){return null}},fetch(){throw Error('unexpected fetch')}});
});

test('retired public entry has no embedded classifieds or forms',()=>{
  const html=read('oportunidades/index.html');
  assert.match(html,/<meta name="robots" content="noindex,follow">/);
  assert.doesNotMatch(html,/<script\b|<form\b|<article\b/i);
  assert.ok(html.includes('href="/"'));
});
