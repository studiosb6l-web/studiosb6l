import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

const root = new URL('../', import.meta.url);

test('reviewed profiles match the bounded source snapshot and preserve search hold', () => {
  const output = execFileSync('python3', ['scripts/render_artist_editorial_batch.py', '--check'], {cwd:root, encoding:'utf8'});
  assert.match(output, /reviewed source records; 0 rendered changes; indexing and advertising untouched/);
  const records = JSON.parse(readFileSync(new URL('data/artist-editorial-batch.json', root), 'utf8'));
  for (const [slug, record] of Object.entries(records)) {
    const page = readFileSync(new URL('concertos/artistas/' + slug + '/index.html', root), 'utf8');
    assert.match(page, /<meta name="robots" content="noindex,follow">/);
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
