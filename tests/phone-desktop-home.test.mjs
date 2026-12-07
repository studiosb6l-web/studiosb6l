import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = page.match(/<script id="b6l-home-phone-desktop-view">([\s\S]*?)<\/script>/)[1];
function view(width, height, coarse, search = '') {
  const viewport = { content: 'width=device-width,initial-scale=1' };
  const enabled = [];
  runInNewContext(js, {
    URLSearchParams,
    window: { screen: { width, height }, matchMedia: () => ({ matches: coarse }), location: { search } },
    document: { querySelector: () => viewport, documentElement: { setAttribute: name => enabled.push(name) } }
  });
  return { viewport: viewport.content, enabled };
}
test('phones start on a full desktop layout and allow browser pinch zoom', () => {
  for (const [width, height] of [[393, 852], [852, 393], [360, 800]]) {
    assert.deepEqual(view(width, height, true), {
      viewport: 'width=1440',
      enabled: ['data-b6l-phone-desktop-view']
    });
  }
});
test('other devices and the explicit compact view keep the responsive viewport', () => {
  for (const args of [[1440, 900, false], [768, 1024, true], [390, 844, false], [393, 852, true, '?lang=pt&view=mobile']]) {
    assert.equal(view(...args).viewport, 'width=device-width,initial-scale=1');
  }
});
