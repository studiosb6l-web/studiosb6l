import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the homepage uses the existing photo of the auditorium behind the cards',()=>{
  const html=read('index.html'),css=read('assets/home-backdrop.css');
  assert.match(html,/<div class="b6l-theatre-backdrop" aria-hidden="true"><\/div>/);
  assert.match(css,/url\("\/assets\/raiox-opera-house\.webp"\)/);
  assert.match(css,/pointer-events:none/);
  assert.doesNotMatch(html,/b6l-background-film|b6l-film-toggle|assets\/home-film\/|src="\/assets\/home-backdrop\.js/);
});
test('photo change preserves the Door, media rails, desktop mobile layout and initial language',()=>{
  const html=read('index.html');
  assert.match(html,/src="\/assets\/arrival\/door\.js\?v=1"/);
  assert.match(html,/data-b6l-wide-tablet/);
  assert.match(html,/<html lang="en">/);
  assert.match(html,/id="language"/);
  assert.match(html,/id="b6l-discography-entry"/);
});
