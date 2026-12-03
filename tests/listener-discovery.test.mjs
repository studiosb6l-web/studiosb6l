import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origin = 'https://www.studiosb6l.com';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const works = [
  ['/obras/romeo-e-julieta/', '/en/works/romeo-and-juliet/', 'romeo-and-juliet-act-ii-scene'],
  ['/obras/salmo-130-de-profundis/', '/en/works/psalm-130-de-profundis/', 'psalmus-cxxx-de-profundis'],
];
for (const [pt, en, slug] of works) {
  for (const [lang, path] of [['pt', pt], ['en', en]]) {
    test(path + ' is linked, localised and embeds the matching catalogue recording', () => {
      const page = read(path.slice(1) + 'index.html');
      const track = 'https://soundcloud.com/banda6latinos/' + slug;
      assert.ok(read('music-store.html').includes('"sound": "' + track + '"'));
      assert.ok(page.includes('<html lang="' + lang + '">'));
      assert.ok(page.includes('rel="canonical" href="' + origin + path + '"'));
      assert.ok(page.includes('hreflang="pt" href="' + origin + pt + '"'));
      assert.ok(page.includes('hreflang="en" href="' + origin + en + '"'));
      const player = page.match(/<iframe[^>]+src="([^"]+)"/);
      assert.ok(player);
      const url = new URL(player[1].replaceAll('&amp;', '&'));
      assert.equal(url.origin + url.pathname, 'https://w.soundcloud.com/player/');
      assert.equal(url.searchParams.get('url'), track);
      assert.equal(url.searchParams.get('auto_play'), 'false');
      assert.ok(page.includes('href="' + track + '"'));
      assert.doesNotMatch(page, /noindex|adsbygoogle|workers\.dev|<form\b/i);
      const entries = read('sitemap.xml').split('\n').filter(line => line.includes('<loc>' + origin + path + '</loc>'));
      assert.equal(entries.length, 1);
      assert.ok(entries[0].includes('hreflang="pt" href="' + origin + pt + '"'));
      assert.ok(entries[0].includes('hreflang="en" href="' + origin + en + '"'));
    });
  }
}
test('Portuguese landing page and both Salve Regina pages link to the new recordings', () => {
  for (const [pt, en] of works) {
    for (const page of ['pt.html', 'obras/salve-regina/index.html']) {
      assert.ok(read(page).includes('href="' + pt + '"'));
    }
    assert.ok(read('en/works/salve-regina/index.html').includes('href="' + en + '"'));
  }
});
