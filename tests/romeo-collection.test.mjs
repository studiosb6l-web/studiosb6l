import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const inventory = JSON.parse(read('docs/catalogue-recording-inventory.json'));
const sitemap = read('sitemap.xml');
const origin = 'https://www.studiosb6l.com';
const hub = inventory.collections['romeo-and-juliet'];
const rows = inventory.recordings.filter(x => x.collection === 'romeo-and-juliet');
const page = (u) => read(u.slice(1) + 'index.html');
test('Romeo and Juliet collection links distinct verified catalogue recordings in both languages', () => {
  assert.equal(new Set(inventory.recordings.map(x => x.recording)).size, inventory.recordings.length);
  assert.ok(rows.length >= 9, "preserve the verified scenes while allowing catalogue growth");
  for (const locale of ['pt', 'en']) {
    assert.ok(page(hub[locale]).includes('rel="canonical" href="' + origin + hub[locale] + '"'));
    for (const row of rows) {
      const file = page(row.pages[locale]);
      assert.ok(page(hub[locale]).includes('href="' + row.pages[locale] + '"'));
      assert.ok(file.includes('href="' + hub[locale] + '"'));
      assert.equal(sitemap.split('<loc>' + origin + row.pages[locale] + '</loc>').length, 2);
      assert.ok(file.includes('rel="canonical" href="' + origin + row.pages[locale] + '"'));
      for (const lang of ['pt', 'en']) {
        assert.ok(file.includes('hreflang="' + lang + '" href="' + origin + row.pages[lang] + '"'));
      }
      const source = file.match(/<iframe[^>]+src="([^"]+)"/)[1];
      const player = new URL(source.replaceAll('&amp;', '&'));
      assert.equal(player.origin + player.pathname, 'https://w.soundcloud.com/player/');
      assert.equal(player.searchParams.get('auto_play'), 'false');
      assert.equal(player.searchParams.get('url'), row.recording);
      assert.ok(file.includes('data-work-share'));
      assert.match(file, /facebook[.]com|data-copy="Facebook"/);
      for (const service of ['Instagram', 'TikTok']) assert.ok(file.includes('data-copy="' + service + '"'));
      assert.match(file, /property="og:image" content="https:\/\//);
      assert.doesNotMatch(file, /Cena II: Ato IV, Cena II|name="robots" content="noindex"/);
    }
  }
});
