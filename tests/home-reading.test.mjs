import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the first homepage links expose both real visitor paths and a non-overlay alerts mount',()=>{
 const html=read('index.html'),section=html.split('<main>')[1].split('id="b6l-education"')[0];
 assert.match(section,/data-home-paths[\s\S]*?href="#playlists"[\s\S]*?href="\/oportunidades\/ofertas\/"[\s\S]*?href="\/concertos\/artistas\/"/);
 assert.match(section,/<div class="b6l-home-entry" id="b6l-home-entry">[\s\S]*?id="b6l-visitor-entry"[\s\S]*?id="b6l-opportunity-inline" hidden/);
 assert.match(html,/id="playlists"/);
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.match(read('assets/home-reading.css'),/#b6l-opportunity-inline #b6l-opportunity-alerts\{position:static!important/);
 assert.match(read('opportunities-preview.js'),/mount&&\(mobile\.matches\|\|compactTouch\(\)\)\?1:3/);
});
test('the homepage groups live offers below search and the piano, and keeps the newsletter near the end',()=>{
 const html=read('index.html');
 const main=html.slice(html.indexOf('<main>'));
 const search=main.indexOf('id="b6l-find"'),piano=main.indexOf('id="home"'),group=main.indexOf('id="home-opportunities"'),education=main.indexOf('id="b6l-education"');
 assert.ok(search>=0&&search<piano&&piano<group&&group<education);
 const header=html.slice(html.indexOf('<header'),html.indexOf('<main>'));
 assert.doesNotMatch(header,/<div class="b6l-(?:artist|distributor)-discovery">/);
 const combined=main.slice(group,education);
 assert.match(combined,/id="b6l-opportunity-inline" hidden[\s\S]*?class="b6l-featured-row"[\s\S]*?data-featured-opportunities hidden/);
 assert.doesNotMatch(combined,/id="newsletter-entry"/);
 assert.ok(main.indexOf('id="newsletter-entry"')>education);
 assert.equal((html.match(/data-featured-opportunities hidden/g)||[]).length,1);
 assert.match(main.slice(search,piano),/<details class="b6l-home-directory">/);
 assert.match(read('assets/home-flow.css'),/\.b6l-opportunity-hub #b6l-classifieds\{width:100%;max-width:none;margin:0\}/);
});
