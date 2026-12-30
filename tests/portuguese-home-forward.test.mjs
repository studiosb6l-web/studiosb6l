import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const legacy = readFileSync(new URL('../pt.html', import.meta.url), 'utf8');
const homepage = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const forward = legacy.match(/<script id="b6l-portuguese-home-forward">([\s\S]*?)<\/script>/)[1];
function redirect(input) {
  const url = new URL(input, 'https://www.studiosb6l.com');
  let output;
  runInNewContext(forward, { URL, window: { location: {
    origin: url.origin, search: url.search, hash: url.hash, replace: (target) => { output = new URL(target); }
  } } });
  return output;
}
test('legacy Portuguese homepage opens the full homepage in Portuguese', () => {
  assert.equal(redirect('/pt.html').href, 'https://www.studiosb6l.com/?lang=pt');
  const target = redirect('/pt.html?utm_source=facebook&lang=en#obsolete');
  assert.equal(target.origin, 'https://www.studiosb6l.com');
  assert.equal(target.searchParams.get('utm_source'), 'facebook');
  assert.equal(target.searchParams.get('lang'), 'pt');
  assert.equal(target.hash, '');
});
test('existing section links forward only to known full homepage sections', () => {
  for (const [from, to] of Object.entries({
    works: 'selected-works', 'repertorio-b6l': 'listen', licensing: 'licensing',
    'b6l-visitor-entry': 'b6l-studio-promo', 'b6l-opening': 'b6l-studio-promo'
  })) {
    assert.ok(homepage.includes('id="' + to + '"'));
    assert.equal(redirect('/pt.html#' + from).hash, '#' + to);
  }
  assert.equal(redirect('/pt.html#//external.example').origin, 'https://www.studiosb6l.com');
});
