import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const preview=read('opportunities-preview.js');

test('retired opportunity routes remain excluded and point to current public destinations',()=>{
  for(const path of ['oportunidades/index.html','oportunidades/pt/index.html','oportunidades/musica/index.html','oportunidades/musica/pt/index.html','oportunidades/ofertas/index.html']){
    const html=read(path);
    assert.match(html,/<meta name="robots" content="noindex,follow">/,path);
    assert.match(html,/Opportunities section removed/,path);
    assert.doesNotMatch(html,/<form\b|<article\b|opportunities-page-language\.js/i,path);
  }
  const page=read('oportunidades/index.html');
  assert.match(page,/href="\/"[^>]*>Go to the STUDIOSB6L homepage/);
  assert.ok(page.includes('href="/?lang=pt"')&&page.includes('Voltar à página inicial'));
  assert.ok(page.includes('href="/educacao/'));
});

test('legacy alert module removes stale markup without network access or timers',()=>{
  let removed=0,lookups=0,requests=0,timers=0;
  const stale={remove(){removed++;}};
  const document={getElementById(id){lookups++;assert.equal(id,'b6l-opportunity-alerts');return stale;}};
  vm.runInNewContext(preview,{document,fetch(){requests++;throw Error('unexpected network request');},setInterval(){timers++;}});
  assert.equal(lookups,1);
  assert.equal(removed,1);
  assert.equal(requests,0);
  assert.equal(timers,0);
});

test('legacy alert module is safe when cached pages have no stale markup',()=>{
  const document={getElementById(){return null;}};
  assert.doesNotThrow(()=>vm.runInNewContext(preview,{document}));
});
