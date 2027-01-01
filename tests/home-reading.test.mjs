import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('homepage leads with the studio and has real visitor and licensing routes',()=>{
 const html=read('index.html');
 const promo=html.indexOf('id="b6l-studio-promo"');
 const visitor=html.indexOf('id="b6l-hero-visitor"');
 assert.ok(promo>=0&&visitor>promo);
 assert.match(html,/<a[^>]*id="b6l-hero-visitor"[^>]*href="\/conta\/\?tipo=visitor#registration-panel"/);
 assert.match(html,/<a href="\/licenciamento\/#original-music-for-film" id="sync-nav"/);
 assert.doesNotMatch(html,/id="b6l-opportunity-inline"|id="b6l-opportunity-alerts"/);
 assert.doesNotMatch(read('opportunities-preview.js'),/fetch\s*\(/);
});
test('studio tools, education and ticket agenda remain linked without retired overlays',()=>{
 const html=read('index.html');
 const studio=html.indexOf('id="b6l-studio-promo"'),lab=html.indexOf('id="b6l-listening-lab"');
 assert.ok(studio>=0&&lab>studio);
 for(const route of ['/guias-estudio/explorar/','/guias-estudio/analisar/','/guias-estudio/label/','/guias-estudio/planos/','/educacao/','/concertos/'])
  assert.ok(html.includes('href="'+route),route);
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.doesNotMatch(html,/id="b6l-opportunity-inline"/);
});
