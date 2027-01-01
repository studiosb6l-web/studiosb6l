import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const watch = read('videos/wonderland/index.html');
const sitemap = read('sitemap.xml');
const path = '/videos/wonderland/';
const canonical = 'https://www.studiosb6l.com' + path;
const media = '/assets/showcase/wonderland-web.mp4';
const thumbnail = '/assets/showcase/wonderland-film.webp';

test('Wonderland is a canonical, prominent native watch page with one existing MP4', () => {
  assert.ok(watch.includes(`<link rel="canonical" href="${canonical}">`));
  assert.equal((watch.match(/rel="canonical"/g) || []).length, 1);
  assert.match(watch, /<main>\s*<h1[^>]*>Wonderland<\/h1>[\s\S]*?<video\b/);
  const tags = watch.match(/<video\b[^>]*>/g);
  assert.equal(tags?.length, 1);
  assert.match(tags[0], /\bcontrols\b/);
  assert.match(tags[0], /\bplaysinline\b/);
  assert.doesNotMatch(tags[0], /\bautoplay\b/);
  assert.ok(tags[0].includes(`poster="${thumbnail}"`));
  assert.ok(watch.includes(`<source src="${media}" type="video/mp4">`));
  assert.ok([media, thumbnail].every(asset => existsSync(new URL('..' + asset, import.meta.url))));
  assert.doesNotMatch(watch, /soundcloud|noindex|Queluz/i);
  assert.match(watch, /Selected stock footage:<\/span>/);
});

test('founder pages link to the watch page with canonical video markup and sitemap entry', () => {
  for (const [file, language] of [['benvindo-da-silva/index.html', 'en'], ['pt/benvindo-da-silva/index.html', 'pt']]) {
    const founder = read(file);
    assert.equal((founder.match(/href="\/videos\/wonderland\//g) || []).length, 1);
    assert.ok(founder.includes(`href="/videos/wonderland/?lang=${language}"`));
  }
  const v = JSON.parse(watch.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(v['@type'], 'VideoObject');
  assert.equal(v.url, canonical);
  assert.equal(v.contentUrl, 'https://www.studiosb6l.com' + media);
  assert.equal(v.thumbnailUrl, 'https://www.studiosb6l.com' + thumbnail);
  assert.equal(v.uploadDate, '2026-12-11T01:37:08Z');
  assert.equal(new Date(v.uploadDate).toISOString(), '2026-12-11T01:37:08.000Z');
  assert.equal(v.duration, 'PT2M');
  assert.ok(!Object.hasOwn(v, 'license'));
  assert.equal(sitemap.split(`<loc>${canonical}</loc>`).length - 1, 1);
  const row = sitemap.match(/<url><loc>https:\/\/www\.studiosb6l\.com\/videos\/wonderland\/<\/loc>.*?<\/url>/s)[0];
  assert.ok(row.includes(`<video:thumbnail_loc>${v.thumbnailUrl}</video:thumbnail_loc>`));
  assert.ok(row.includes(`<video:content_loc>${v.contentUrl}</video:content_loc>`));
  assert.ok(row.includes('<video:duration>120</video:duration>'));
});
