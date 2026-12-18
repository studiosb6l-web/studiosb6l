import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync('assets/studio-entry-language.js', 'utf8');
function context(address, saved = '') {
  const window = {};
  runInNewContext(script, {
    window, URL, URLSearchParams, location: new URL(address),
    localStorage: { getItem: () => saved },
  });
  return window.b6lStudioLanguage;
}

test('study and account navigation use the same ten available locale codes', () => {
  const paths = ['label/index.html', 'raio-x/estudio/index.html', 'conta/index.html'];
  for (const path of paths) {
    assert.match(readFileSync(path, 'utf8'), /src="\/assets\/studio-entry-language\.js"/);
  }
  for (const code of ['en', 'pt', 'es', 'fr', 'de', 'ja', 'zh', 'ar', 'ru', 'uk']) {
    assert.equal(context('https://example.test/?lang='+code, 'fr').selected(), code);
  }
  assert.equal(context('https://example.test/?lang=zh-Hans').selected(), 'zh');
  assert.equal(context('https://example.test/?lang=invalid', 'pt-PT').selected(), 'pt');
  assert.equal(context('https://example.test/').selected(), 'en');
});

test('each added locale has meaningful strings for the actions visitors use', () => {
  const { translate } = context('https://example.test/');
  for (const phrase of ['Open recording studio', 'Control room',
    'Upload and analyze my music', 'Choose an MP3 file', 'Choose a plan to analyze your MP3',
    'Sign in / Register', 'Platform sections']) {
    const rendered = ['es', 'fr', 'de', 'ja', 'zh', 'ar', 'ru', 'uk'].map(code => translate(phrase, code));
    assert.equal(new Set(rendered).size, 8, phrase);
    assert.ok(rendered.every(text => text.length && text !== phrase), phrase);
  }
});

test('localizing links preserves plan parameters and fragments and skips off-site links', () => {
  const { localizeLinks } = context('https://example.test/label/?lang=ja');
  const links = [
    '/conta/?tipo=visitor&lang=en#registration-panel',
    '/?lang=en#b6l-membership-preview',
    'https://worker.example/estudio/?sala=label',
    '//worker.example/estudio/?sala=label',
  ].map(href => ({ href, getAttribute() { return this.href; }, setAttribute(key, value) { this[key] = value; } }));
  localizeLinks({ querySelectorAll: () => links }, 'ja', 'a');
  assert.deepEqual(links.map(a => a.href), [
    '/conta/?tipo=visitor&lang=ja#registration-panel',
    '/?lang=ja#b6l-membership-preview',
    'https://worker.example/estudio/?sala=label',
    '//worker.example/estudio/?sala=label',
  ]);
});
