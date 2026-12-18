import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('both original city paths retain server-rendered dates, names, canonicals and official ticket links', () => {
  for (const [city, language, total, domains] of [
    ['lisboa','pt',6,['www.ccb.pt','gulbenkian.pt','www.metropolitana.pt']],
    ['barcelona','es',3,['www.bcnclassics.cat']]
  ]) {
    const source = read('concertos/'+city+'/index.html');
    assert.match(source,new RegExp('<html lang="'+language+'" data-concert-city="'+city+'"'));
    assert.ok(source.includes('rel="canonical" href="https://www.studiosb6l.com/concertos/'+city+'/"'));
    const events = [...source.matchAll(/<article>([\s\S]*?)<\/article>/g)];
    assert.equal(events.length,total);
    for (const [,event] of events) {
      assert.match(event,/<time[^>]* datetime="[^"]+"/);
      assert.ok(event.includes('lang="'+language+'" dir="ltr"'));
      assert.ok(domains.includes(new URL(event.match(/href="(https:[^"]+)"/)[1]).hostname));
    }
    assert.ok(source.includes('id="b6l-city-concert-language" class="b6l-unified-language-picker" hidden'));
    assert.ok(source.includes('defer src="/assets/city-concert-language.js'));
  }
});

test('the city agenda translations all cover the same 24 labels', () => {
  const source = read('assets/city-concert-language.js');
  const copies = [...source.matchAll(/^    (\w+): '([^\n]+)'[,\n]/gm)];
  assert.deepEqual(copies.map(m=>m[1]),['pt','en','es','fr','de','ja','zh','ar','ru','uk']);
  for (const [,locale,text] of copies) assert.equal(text.split('|').length,24,locale);
  assert.match(source,/Europe\/Lisbon/);
  assert.match(source,/Europe\/Madrid/);
});
