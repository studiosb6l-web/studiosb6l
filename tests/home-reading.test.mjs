import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the first homepage links expose both real visitor paths and a non-overlay alerts mount',()=>{
 const html=read('index.html'),section=html.split('<main>')[1];
 assert.match(section,/data-home-paths[\s\S]*?href="#playlists"[\s\S]*?href="\/oportunidades\/ofertas\/"[\s\S]*?href="\/concertos\/artistas\/"/);
 assert.match(section,/<div class="b6l-home-entry" id="b6l-home-entry">[\s\S]*?id="b6l-visitor-entry"[\s\S]*?id="b6l-opportunity-inline" hidden/);
 assert.match(html,/id="playlists"/);
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.match(read('assets/home-reading.css'),/#b6l-opportunity-inline #b6l-opportunity-alerts\{position:static!important/);
 assert.match(read('opportunities-preview.js'),/mount&&\(mobile\.matches\|\|compactTouch\(\)\)\?1:3/);
});
test('the studio comes first, with secondary offers and newsletter below',()=>{
 const html=read('index.html');
 const main=html.slice(html.indexOf('<main>'));
 const search=main.indexOf('id="b6l-find"'),piano=main.indexOf('id="home"'),group=main.indexOf('id="home-opportunities"'),studio=main.indexOf('id="studio-home"'),newsletter=main.indexOf('id="newsletter-entry"');
 assert.ok(studio>=0&&studio<search&&search<piano&&piano<group&&group<newsletter);
 const header=html.slice(html.indexOf('<header'),html.indexOf('<main>'));
 assert.doesNotMatch(header,/<div class="b6l-(?:artist|distributor)-discovery">/);
 const combined=main.slice(group,newsletter);
 assert.match(combined,/id="b6l-opportunity-inline" hidden/);
 assert.doesNotMatch(html,/data-featured-opportunities hidden|id="(?:b6l-advertising|b6l-featured-title|b6l-professional-directory|b6l-education)"/);
 assert.doesNotMatch(html,/href="\/advertising\/"/);
 assert.match(header,/<a[^>]*id="studio-education-menu"[^>]*href="\/educacao\/"/);
 const tools=main.slice(studio,search);
 for (const route of ['/label/','/raio-x/estudio/','/mesa-de-stems/','/en/studio-tools/']) {
   assert.equal(main.split('href="'+route+'"').length,2,route);
   assert.ok(tools.includes('href="'+route+'"'),route);
 }
 assert.match(tools,/<video controls playsinline preload="none" poster="\/assets\/studio\/label-demo-home.webp"/);
 assert.doesNotMatch(tools,/<video[^>]*\bautoplay\b/);
 assert.match(main.slice(search,piano),/<details class="b6l-home-directory">/);
 assert.match(read('assets/home-flow.css'),/\.b6l-opportunity-hub #b6l-classifieds\{width:100%;max-width:none;margin:0\}/);
});
