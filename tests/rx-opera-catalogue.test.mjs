import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';

test('the catalogue uses the shared theatre background without intercepting controls',()=>{
 const page=file('raio-x/index.html','utf8');
 const catalogue=file('assets/raiox-opera-catalogue.css','utf8');
 const editorial=file('assets/editorial-pages.css','utf8');
 const backdrop=file('assets/internal-opera-backdrop.css','utf8');
 const homeBackdrop=file('assets/home-backdrop.css','utf8');
 const image=file('assets/raiox-opera-house.webp');
 assert.match(page,/<body class="rx-opera-catalogue">/);
 assert.match(page,/href="\/assets\/raiox-opera-catalogue\.css\?v=[^"]+"/);
 assert.match(page,/href="\/assets\/editorial-pages\.css\?v=[^"]+"/);
 assert.match(editorial,/@import url\("\/assets\/internal-opera-backdrop\.css\?v=[^"]+"\)/);
 assert.match(backdrop,/body:not\(\.b6l-cinematic-home\)::before\s*\{[^}]+position: fixed;[^}]+pointer-events: none;/s);
 assert.match(catalogue,/\.rx-opera-catalogue \.rx-catalog\s*\{[^}]+z-index: 1;/s);
 assert.match(backdrop,/url\("\/assets\/raiox-opera-house\.webp"\)/);
 assert.match(homeBackdrop,/url\("\/assets\/raiox-opera-house\.webp"\)/);
 assert.ok(image.length<140000);
 assert.equal(image.toString('ascii',8,12),'WEBP');
 for(const path of ['index.html','label/index.html','raio-x/estudio/index.html','obras/dominus-tecum/index.html']){
  assert.doesNotMatch(file(path,'utf8'),/raiox-opera-catalogue\.css/);
 }
});
