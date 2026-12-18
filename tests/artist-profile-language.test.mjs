import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const asset = readFileSync('assets/artist-profile-language.js', 'utf8');
const localeSource = asset.slice(asset.indexOf('const b6lArtistProfileLocale ='), asset.indexOf('(()=>{const supported='));
const locales = ['pt', 'en', 'es', 'fr', 'de', 'ja', 'zh-Hans', 'ar', 'ru', 'uk'];
const document = { documentElement: { lang: '' } };
const locale = runInNewContext(localeSource+'\nb6lArtistProfileLocale', {
  URL, document, location: new URL('https://www.studiosb6l.com/concertos/artistas/queen-q15862/'),
});

test('each artist locale translates all generic video hub, fallback and navigation copy', () => {
  const values = {};
  for (const language of locales) {
    document.documentElement.lang = language;
    const messages = locale.messages();
    assert.equal(Object.keys(messages).length, 23);
    for (const [k,v] of Object.entries(messages)) {
      assert.ok(v.length > 0, language + ': ' + k);
      (values[k] ||= new Set()).add(v);
    }
    assert.ok(messages.musicVideo.includes('{artist}'), language);
  }
  assert.ok(Object.values(values).every(set => set.size >= 8));
});
test('discovery and account navigation keep the locale, path, queries and anchors', () => {
  for (const language of locales) {
    document.documentElement.lang = language;
    const key = language.split('-')[0];
    assert.equal(locale.link('/concertos/artistas/?role=band#results'), '/concertos/artistas/?role=band&lang='+key+'#results');
    assert.equal(locale.link('/conta/'), '/conta/?lang='+key);
  }
  assert.equal(locale.valid('pt-PT'),'pt');
  assert.equal(locale.valid('zh-Hans'),'zh');
  assert.equal(locale.valid('__proto__'),'');
});
