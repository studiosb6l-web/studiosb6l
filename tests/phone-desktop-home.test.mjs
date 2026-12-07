import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = page.match(/<script id="b6l-home-phone-desktop-view">([\s\S]*?)<\/script>/)[1];
function view(width, height, coarse, search = '', navigator = {}) {
  const viewport = { content: 'width=device-width,initial-scale=1' };
  const enabled = [];
  runInNewContext(js, {
    URLSearchParams,
    window: { navigator: { userAgent: 'Desktop', platform: 'Linux', maxTouchPoints: 0, ...navigator }, screen: { width, height }, matchMedia: () => ({ matches: coarse }), location: { search } },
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

test('Android tablets and iPads in desktop-UA mode receive the full layout', () => {
  for (const [width, height, navigator] of [
    [800, 1280, { userAgent: 'Android 16', maxTouchPoints: 5 }],
    [820, 1180, { userAgent: 'Mozilla/5.0 (iPad)', maxTouchPoints: 5 }],
    [1024, 1366, { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 }]
  ]) {
    assert.deepEqual(view(width, height, false, '', navigator), {
      viewport: 'width=1440',
      enabled: ['data-b6l-phone-desktop-view', 'data-b6l-wide-tablet']
    });
    assert.equal(view(width, height, false, '?view=mobile', navigator).viewport, 'width=device-width,initial-scale=1');
  }
  assert.equal(view(1440, 900, false, '', { platform: 'MacIntel', maxTouchPoints: 0 }).viewport, 'width=device-width,initial-scale=1');
  assert.equal(view(393, 852, false, '', { userAgent: 'Mozilla/5.0 (iPhone)' }).viewport, 'width=1440');
});
