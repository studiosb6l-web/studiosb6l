import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the first homepage links expose both real visitor paths and a non-overlay alerts mount',()=>{
 const html=read('index.html'),section=html.split('<main>')[1].split('id="b6l-education"')[0];
 assert.match(section,/data-home-paths[\s\S]*?href="#listen"[\s\S]*?href="\/oportunidades\/"/);
 assert.match(section,/<div class="b6l-home-entry" id="b6l-home-entry">[\s\S]*?id="b6l-visitor-entry"[\s\S]*?id="b6l-opportunity-inline" hidden/);
 assert.match(html,/id="listen"/);
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.match(read('assets/home-reading.css'),/#b6l-opportunity-inline #b6l-opportunity-alerts\{position:static!important/);
 assert.match(read('opportunities-preview.js'),/mount&&mobile\.matches\?1:3/);
});
