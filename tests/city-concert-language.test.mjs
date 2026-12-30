import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('legacy city paths point to the canonical France/Spain agenda', () => {
  for (const city of ['lisboa','barcelona']) {
    const source=read('concertos/'+city+'/index.html');
    assert.match(source, /<meta name="robots" content="noindex,follow">/);
    assert.ok(source.includes('rel="canonical" href="https://www.studiosb6l.com/concertos/"'));
    assert.match(source,/href="\/concertos\//);
    assert.doesNotMatch(source,/<form\b|<script\b/i);
  }
  const agenda=read('concertos/index.html');
  assert.match(agenda,/assets\/ticket-agenda\/agenda\.js/);
  assert.match(agenda,/id="ticket-country"/);
  assert.match(agenda,/rel="sponsored noopener noreferrer"/);
});

test('the city agenda translations all cover the same 24 labels', () => {
  const source = read('assets/city-concert-language.js');
  const copies = [...source.matchAll(/^    (\w+): '([^\n]+)'[,\n]/gm)];
  assert.deepEqual(copies.map(m=>m[1]),['pt','en','es','fr','de','ja','zh','ar','ru','uk']);
  for (const [,locale,text] of copies) assert.equal(text.split('|').length,24,locale);
  assert.match(source,/Europe\/Lisbon/);
  assert.match(source,/Europe\/Madrid/);
});
