import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

const root = new URL('../', import.meta.url);
const searchAdmitted = new Set(['rory-gallagher-q331922','kerry-ellis-q463608']);

test('reviewed profiles match the bounded source snapshot and preserve search hold', () => {
  const output = execFileSync('python3', ['scripts/render_artist_editorial_batch.py', '--check'], {cwd:root, encoding:'utf8'});
  assert.match(output, /reviewed source records; 0 rendered changes; exact search allowlist enforced; advertising untouched/);
  const records = JSON.parse(readFileSync(new URL('data/artist-editorial-batch.json', root), 'utf8'));
  const sitemap = readFileSync(new URL('sitemap.xml', root), 'utf8');
  for (const [slug, record] of Object.entries(records)) {
    const page = readFileSync(new URL('concertos/artistas/' + slug + '/index.html', root), 'utf8');
    const robots = searchAdmitted.has(slug) ? 'index,follow' : 'noindex,follow';
    assert.ok(page.includes('<meta name="robots" content="' + robots + '">'), slug);
    const canonical = 'https://www.studiosb6l.com/concertos/artistas/' + slug + '/';
    assert.ok(page.includes('<link rel="canonical" href="' + canonical + '">'), slug);
    assert.equal(sitemap.split('<loc>' + canonical + '</loc>').length - 1, searchAdmitted.has(slug) ? 1 : 0, slug);
    assert.doesNotMatch(page, /name="b6l-editorial-review" content="approved"|adsbygoogle/, slug);
    assert.match(page, /Ficha editorial independente, não oficial/);
    assert.ok(page.indexOf('id="artist-editorial"') < page.indexOf('id="verified-details"'), slug);
    assert.equal(page.includes('data-editorial-dated="news"'), !!record.news?.length, slug);
    assert.equal(page.includes('data-editorial-dated="events"'), !!record.events?.length, slug);
    assert.equal(page.includes('Ainda não existem publicações editoriais confirmadas nesta ficha.'), false, slug);
  }
  assert.equal(new Set(Object.values(records).map(r => r.headline)).size, Object.keys(records).length);
});

test('expired or empty dated groups disappear without replacing independent editorial copy', () => {
  const script=readFileSync(new URL('assets/artist-editorial-freshness.js',root),'utf8');
  function block(dates) {
    const items = dates.map(date => ({dataset:{editorialUntil:date},remove(){this.gone=true;}}));
    return {items,gone:false,querySelectorAll:()=>items,querySelector:()=>items.find(row=>!row.gone),remove(){this.gone=true;}};
  }
  const old=block(['2026-12-13']), mixed=block(['2026-12-13','2026-12-14','2027-01-03']), empty=block([]);
  class FixedDate extends Date { constructor(){super('2026-12-14T18:00:00Z');} }
  runInNewContext(script,{Date:FixedDate,document:{querySelectorAll:()=>[old,mixed,empty]}});
  assert.equal(old.gone,true);
  assert.equal(empty.gone,true);
  assert.equal(mixed.gone,false);
  assert.deepEqual(mixed.items.map(row=>!!row.gone),[true,false,false]);
});
