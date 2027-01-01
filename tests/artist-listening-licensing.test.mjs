import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const home = read('index.html');
const catalogue = read('catalogue.html');
const oldSpotify = '0zgWyuaWgVpp4VmwoBZeU4';

test('both public entry points offer distinct listening and licensing shortcuts', () => {
  for (const [page, prefix] of [[home, '/catalogue.html'], [catalogue, '']]) {
    const nav = page.match(/<nav aria-label="Main navigation">(.+?)<\/nav>/s)[1];
    assert.ok(nav.includes(`href="${prefix}#where-to-listen" id="where-to-listen-nav"`));
    const licensing = page === home ? '/licenciamento/#original-music-for-film' : '#licensing';
    const licensingNav = page === home ? page.match(/<nav class="header-shortcuts" aria-label="Services">([\s\S]+?)<\/nav>/)[1] : nav;
    assert.ok(licensingNav.includes('href="'+licensing+'" id="sync-nav"'));
    assert.match(read('licenciamento/index.html'), /id="original-music-for-film"/);
    for (const title of ['Where to listen', 'Onde ouvir', 'Licensing for film &amp; TV', 'Licenciamento para cinema e TV']) {
      assert.ok(nav.includes(title) || licensingNav.includes(title));
    }
    assert.ok(!page.includes(oldSpotify));
  }
});

test('one artist profile row has the official platforms and release links remain separate', () => {
  assert.equal((home.match(/id="where-to-listen"/g) || []).length, 0);
  assert.equal((catalogue.match(/id="where-to-listen"/g) || []).length, 1);
  const links = catalogue.match(/<section id="where-to-listen"[^>]*>(.*?)<\/section>/s)[1];
  for (const url of [
    'https://open.spotify.com/artist/4K6J65P6kux1MGx7n5KKtm',
    'https://music.amazon.com/artists/B0GLXT7SHK/banda-6-latinos',
    'https://music.apple.com/es/artist/banda-6-latinos/1875143007',
    'https://music.youtube.com/channel/UCv80-gCR302MrimEjoGNmbQ',
    'https://www.deezer.com/artist/371701511',
    'https://tidal.com/artist/banda-6-latinos/74099516'
  ]) assert.ok(links.includes(`href="${url}"`));
  assert.equal((links.match(/<a href=|<a class=/g) || []).length, 6);
  const releases = catalogue.match(/<section[^>]* id="b6l-discography"[^>]*>(.*?)<\/section>/s)[1];
  assert.match(releases, /deezer\.com\/album\//);
  assert.match(releases, /listen\.tidal\.com\/album\//);
});

test('licensing routes to selected catalogue works and the studio, not account portals', () => {
  const block = catalogue.match(/<section[^>]*id="licensing"[^>]*>(.*?)<\/section>/s)[1];
  assert.match(block, /id="sync-catalog-action" href="#selected-works"/);
  assert.match(block, /mailto:studiosb6l@gmail\.com\?subject=/);
  assert.match(block, /No use is authorised without a separate written agreement/);
  assert.doesNotMatch(block, /wegetartists|artistportal|cloudflare|workers\.dev/i);
  assert.match(catalogue, /id="selected-works"/);
  assert.match(catalogue, /subject=Licensing%20enquiry%20%E2%80%94%20Before%20Forever/);
});
