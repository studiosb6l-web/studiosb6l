import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const host='https://www.studiosb6l.com/';
const languages=['pt','es','en','fr','de','ja','zh','ar','ru','uk'];
const expected=new Map(languages.map(code=>[({zh:'zh-Hans',ar:'ar-SA'}[code]||code),host+code+'.html']));
test('all eleven landing pages reference the same ten actual alternatives, including themselves',()=>{
 for(const page of ['index',...languages]){
  const html=read(page+'.html');
  const found=[...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  const alts=new Map(found.map(([,lang,href])=>[lang,href]));
  assert.equal(found.length,11,page);
  assert.equal(alts.size,11,page);
  for(const [lang,href] of expected)assert.equal(alts.get(lang),href,`${page}/${lang}`);
  assert.equal(alts.get('x-default'),host,page);
 }
});
test('opportunity search result has a specific title, indexable canonical and useful static copy',()=>{
 const html=read('oportunidades/index.html');
 assert.match(html,/<title>Audições e vagas em música e dança \| STUDIOSB6L<\/title>/);
 assert.match(html,/<h1>Audições, vagas e oportunidades em música e dança<\/h1>/);
 assert.match(html,/<link rel="canonical" href="https:\/\/www\.studiosb6l\.com\/oportunidades\/">/);
 assert.match(html,/<meta name="robots" content="index,follow">/);
 assert.match(html,/Usa os filtros de categoria e país/);
 assert.doesNotMatch(html,/<link[^>]+hreflang=/);
});
