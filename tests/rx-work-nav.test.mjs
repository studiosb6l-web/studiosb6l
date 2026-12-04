import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

const get = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('every Raio-X work has previous, catalogue and next links by the player', () => {
  const links = [...get('raio-x/index.html').matchAll(/href="(\/obras\/[^"]+\/#listen)"/g)].map(([, href]) => href);
  assert.equal(links.length, new Set(links).size);
  assert.ok(links.length > 1);
  for (const [i, href] of links.entries()) {
    const page = get(href.slice(1).replace('#listen', 'index.html'));
    const header = page.match(/<header class="top">.*?<\/header>/)?.[0];
    assert.match(header, /class="button rx-catalog-shortcut" href="\/raio-x\/\?lang=pt">Catálogo Raio-X<\/a>/);
    assert.doesNotMatch(header, /catalogue\.html/);
    const controls = page.match(/<h2 id="listen">[^<]+<\/h2>\s*<nav class="rx-work-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(controls, href);
    assert.deepEqual([...controls.matchAll(/data-rx-nav="(prev|catalogue|next)" href="([^"]+)"/g)].map(([, kind, url]) => [kind, url]), [
      ['prev', links.at(i - 1)],
      ['catalogue', '/raio-x/?lang=pt'],
      ['next', links[(i + 1) % links.length]],
    ]);
    assert.ok(page.indexOf(controls) < page.indexOf('data-rx-player'), href);
  }
});
