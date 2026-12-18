import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const page = readFileSync(new URL('../music-store.html', import.meta.url), 'utf8');
test('the public store explains guest purchase in all supported languages', () => {
  const copy = JSON.parse(page.match(/const copy = (\{.*?\});\s*const trackPrice/s)[1]);
  const locales = ['pt','en','es','fr','de','ja','zh','ar','ru','uk'];
  assert.deepEqual(Object.keys(copy).sort(), locales.sort());
  for (const locale of locales) {
    assert.match(page, new RegExp('<option value="' + locale + '"'));
    assert.deepEqual(Object.keys(copy[locale]), Object.keys(copy.pt));
  }
  assert.ok(Object.values(copy).every(x=>x.storeEntryTitle&&x.storeEntryText));
  assert.ok(page.indexOf('id="music-store-entry-notice"')<page.indexOf('id="track-heading"'));
  assert.ok(page.includes("renderLanguage(requested || preferred || 'en');"));
});
test('a guest still goes directly to the existing music checkout at the same price', () => {
  const code=page.match(/function checkoutUrl\(ids\) \{[\s\S]*?\n\}/)[0];
  const destination=new URL(runInNewContext(code+"\ncheckoutUrl(['GZDO4'])",{URL}));
  assert.equal(destination.origin,'https://payhip.com');
  assert.equal(destination.pathname,'/buy');
  assert.equal(destination.searchParams.get('link'),'GZDO4');
  assert.ok(page.includes('const trackPrice = 299;'));
});
