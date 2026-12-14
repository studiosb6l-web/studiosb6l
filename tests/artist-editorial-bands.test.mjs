import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');

test('distinct band guide snapshots preserve noindex and keep optional line-up data factual and dated', () => {
  const output = execFileSync('python3', ['scripts/render_artist_editorial_bands.py', '--check'], {
    cwd:root, encoding:'utf8', env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}
  });
  assert.match(output, /10 independently verified band profiles; 0 rendered changes; index and ads held/);
  const records = JSON.parse(read('data/artist-editorial-bands.json'));
  assert.equal(new Set(Object.values(records).map(r=>r.headline)).size, 10);
  for (const [slug, r] of Object.entries(records)) {
    const page = read('concertos/artistas/'+slug+'/index.html');
    assert.match(page, /Ficha editorial independente, não oficial/);
    assert.ok(page.includes('href="/concertos/artistas/"'), slug);
    assert.match(page, /<meta name="robots" content="noindex,follow">/);
    assert.doesNotMatch(page, /name="b6l-editorial-review" content="approved"|adsbygoogle/, slug);
    assert.equal(page.includes('data-editorial-dated="news"'), !!r.news?.length, slug);
    assert.equal(page.includes('data-editorial-dated="events"'), !!r.events?.length, slug);
    for (const row of [...(r.events||[]), ...(r.news||[])]) assert.ok(page.includes('<time datetime="'+row.date+'">'), slug);
    assert.ok(page.indexOf('id="artist-editorial"') < page.indexOf('id="verified-details"'), slug);
  }
  assert.match(read('concertos/artistas/we-are-scientists-q388213/index.html'),/como convidados de The Psychedelic Furs/);
  assert.match(read('concertos/artistas/bohse-onkelz-q163783/index.html'),/Abertura: Elm Street/);
});
