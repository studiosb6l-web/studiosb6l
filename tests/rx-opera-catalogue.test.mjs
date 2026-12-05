import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
test('the lightweight theatre background is scoped to the catalogue and does not intercept controls',()=>{
 const page=file('raio-x/index.html','utf8');
 const css=file('assets/raiox-opera-catalogue.css','utf8');
 const image=file('assets/raiox-opera-house.webp');
 assert.match(page,/<body class="rx-opera-catalogue">/);
 assert.match(page,/href="\/assets\/raiox-opera-catalogue\.css\?v=2"/);
 assert.match(css,/\.rx-opera-catalogue::before\s*\{[^}]+position: fixed;[^}]+pointer-events: none;/s);
 assert.match(css,/\.rx-opera-catalogue \.rx-catalog\s*\{[^}]+z-index: 1;/s);
 assert.match(css,/\.rx-opera-catalogue::before\s*\{[^}]+filter: brightness\(1\.2\);/s);
 assert.match(css,/url\("\/assets\/raiox-opera-house\.webp"\)/);
 assert.ok(image.length<140000);
 assert.equal(image.toString('ascii',8,12),'WEBP');
 for(const path of ['index.html','label/index.html','raio-x/estudio/index.html','obras/dominus-tecum/index.html']){
  assert.doesNotMatch(file(path,'utf8'),/raiox-opera-catalogue\.css/);
 }
});
