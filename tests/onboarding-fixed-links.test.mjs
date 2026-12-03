import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
for(const path of ['index.html','catalogue.html']) test(path+' onboarding links only use fixed allowed paths',()=>{
 const html=readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const def=html.match(/<script>(function b6lOnboardingLinks\(lang\)[^<]+)<\/script>/)[1];
 const routes=runInNewContext(def+';b6lOnboardingLinks');
 for(const lang of ['pt','es','en','fr','de','ja','zh','ar','ru','uk']){
  const [promoter,company,artist]=routes(lang);
  assert.equal(promoter,'/colaborar/?tipo=promotor&lang='+lang);
  assert.equal(company,'/colaborar/?tipo=empresa&lang='+lang);
  assert.equal(artist,lang==='pt'?'/artistas/':'/artistas/'+lang+'/');
 }
 assert.equal(routes('unknown')[2],'/artistas/en/');
 assert.ok(html.includes('b6lOnboardingLinks(lang)[i]'));
 assert.ok(html.includes("document.getElementById('professional-artist-link').href=b6lOnboardingLinks(lang)[2]"));
});
