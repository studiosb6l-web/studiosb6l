import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the opening preserves the original columns and television before the studio',()=>{
 const html=read('index.html');
 const hero=html.indexOf('id="b6l-studio-promo"'),studio=html.indexOf('id="studio-home"');
 assert.ok(hero>=0&&studio>hero);
 const opening=html.slice(hero,studio);
 assert.match(opening,/studio-glass-frame|B6L_Glass_Cinematic|studio-promo/i);
 assert.doesNotMatch(html,/<div class="b6l-(?:artist|distributor)-discovery">/);
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
});
test('studio tools remain reachable and retired opportunity offers are not on the home',()=>{
 const html=read('index.html');
 const start=html.indexOf('id="studio-home"'),end=html.indexOf('id="newsletter-entry"');
 assert.ok(start>=0&&end>start);
 for(const route of ['/label/','/raio-x/estudio/','/mesa-de-stems/']) assert.ok(html.includes('href="'+route+'"'),route);
 assert.doesNotMatch(html,/href="\/oportunidades\/ofertas\/"/);
 assert.doesNotMatch(html,/data-featured-opportunities hidden|id="(?:b6l-advertising|b6l-featured-title|b6l-professional-directory|b6l-education)"/);
 assert.doesNotMatch(html,/href="\/advertising\/"/);
 assert.match(html,/id="studio-education-menu"[^>]*href="\/educacao\/"/);
});
