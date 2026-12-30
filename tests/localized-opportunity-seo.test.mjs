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
test('retired opportunities are not presented as indexable landing pages',()=>{
 const sitemap=read('sitemap.xml');
 for(const path of ['oportunidades/index.html','oportunidades/pt/index.html']){
  const html=read(path);
  assert.match(html,/<meta name="robots" content="noindex,follow">/);
  assert.doesNotMatch(html,/<form\b|<script\b|mailto:/i);
 }
 for(const url of [host+'oportunidades/',host+'oportunidades/pt/'])
  assert.ok(!sitemap.includes('<loc>'+url+'</loc>'));
});
