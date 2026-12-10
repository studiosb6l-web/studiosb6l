import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the first homepage card links directly to the existing sign-in portal, not registration',()=>{
 for(const page of ['index','pt','es','fr','de','ja','zh','ar','ru','uk']){
  const html=read(page+'.html'),section=html.match(/<main>\s*<section class="b6l-account-entry"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section,page);
  assert.match(section,/href="https:\/\/studiosb6l-artists-api\.studiosb6l\.workers\.dev\/conta\/"/);
  assert.doesNotMatch(section,/<form|<input|registration-panel|checkout/);
  assert.match(html,/tipo=visitor/);
 }
});
test('the primary home card follows locale switches',()=>{
 const nodes=[0,1,2].map(n=>({dataset:{accountEntryCopy:n}}));let callback;
 const root={lang:'pt-PT'};
 vm.runInNewContext(read('assets/home-account-entry.js'),{document:{documentElement:root,querySelectorAll:()=>nodes},MutationObserver:class{constructor(f){callback=f} observe(){}}});
 assert.equal(nodes[0].textContent,'Já tem conta?');
 assert.equal(nodes[2].textContent,'Entrar na minha conta');
 root.lang='es';callback();
 assert.equal(nodes[2].textContent,'Entrar en mi cuenta');
 root.lang='unsupported';callback();
 assert.equal(nodes[2].textContent,'Sign in to my account');
});
