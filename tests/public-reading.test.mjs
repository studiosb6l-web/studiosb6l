import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the six work pages preserve the player and sharing and isolate reading styles',()=>{
 const works=['obras/romeo-e-julieta','obras/salmo-130-de-profundis','obras/salve-regina','en/works/romeo-and-juliet','en/works/psalm-130-de-profundis','en/works/salve-regina'];
 for(const slug of works){
  const html=read(slug+'/index.html');
  assert.match(html,/<body class="b6l-work-reading">/);
  assert.match(html,/<section class="work-listen" aria-labelledby="listen">\s*<h2 id="listen">/);
  assert.match(html,/<iframe class="player"[^>]+https:\/\/w\.soundcloud\.com\/player/);
  assert.equal((html.match(/data-work-share(?=[\s>])/g)||[]).length,1);
 }
});
test('opportunity filters precede promotional boxes and country search is accent-insensitive',()=>{
 const html=read('oportunidades/index.html');
 assert.ok(html.indexOf('id="ofertas"')<html.indexOf('Para entidades que contratam'));
 assert.match(html,/dateTime=o\.deadlineDate/);
 const func=html.slice(html.indexOf('function countrySearch'),html.indexOf('function renderClassifieds'));
 const ctx=vm.createContext({});
 vm.runInContext(func,ctx);
 assert.equal(ctx.countrySearch(' Japão '),'japao');
 assert.equal(ctx.countrySearch('Países Baixos'),'paises baixos');
});
