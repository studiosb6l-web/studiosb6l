import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('the personal Raio-X shows the full video button before the charts without bypassing the existing plan gate',()=>{
 const html=read('raio-x/estudio/index.html');
 const controls=html.match(/<section class="rx-own-player".*?<\/section>/s)[0];
 assert.match(controls,/<div class="rx-own-export"><button[^>]+data-rx-download-full data-rx-requires-plan aria-haspopup="dialog">Download full analysis video<\/button>/);
 assert.ok(controls.indexOf('data-rx-download-full')<controls.indexOf('Choose an MP3 file'));
 assert.match(html,/"Download full analysis video","Descarregar vídeo completo da análise"/);
 assert.equal((html.match(/data-rx-download-full/g)||[]).length,1);
});

test('only the final three personal studio meters form a single three-column row',()=>{
 const html=read('raio-x/estudio/index.html');
 const cards=html.match(/<h2>Studio metering<\/h2><div class="analysis-grid rx-own-final-meters">(.*?)<\/section>/s)[1];
 assert.deepEqual([...cards.matchAll(/<h3>(\d+) ·/g)].map(m=>Number(m[1])),[9,10,11]);
 assert.match(html,/#work-analysis \.rx-own-final-meters\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
