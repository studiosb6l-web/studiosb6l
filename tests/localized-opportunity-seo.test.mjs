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
test('opportunities use crawlable English default and a reciprocal Portuguese alternative',()=>{
 const pages=[['en','oportunidades/index.html',host+'oportunidades/','Auditions, jobs and opportunities in music and dance'],['pt','oportunidades/pt/index.html',host+'oportunidades/pt/','Audições, vagas e oportunidades em música e dança']];
 const sitemap=read('sitemap.xml');
 for(const [lang,path,url,heading] of pages){
  const html=read(path);
  assert.ok(html.includes('<html lang="'+lang+'">'));
  assert.ok(html.includes('<h1>'+heading+'</h1>'));
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
  assert.match(html,/<meta name="robots" content="index,follow">/);
  assert.ok(sitemap.includes('<loc>'+url+'</loc>'));
  for(const [code,,href] of [...pages,['x-default','',pages[0][2]]])assert.ok(html.includes('hreflang="'+code+'" href="'+href+'"'));
 }
});
