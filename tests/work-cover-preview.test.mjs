import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const works = [
  {
    "pt": "obras/romeo-e-julieta",
    "en": "en/works/romeo-and-juliet",
    "url": "https://i1.sndcdn.com/artworks-TLz4OOyRZkQQ3E4M-DJkfaw-t500x500.jpg",
    "localUrl": "https://www.studiosb6l.com/assets/raiox-covers/romeo-e-julieta.jpg",
    "w": 500,
    "h": 500,
    "mime": "image/jpeg"
  },
  {
    "pt": "obras/salmo-130-de-profundis",
    "en": "en/works/psalm-130-de-profundis",
    "url": "https://i1.sndcdn.com/artworks-98E3yVzly6HNWleB-BXAr7w-t500x500.jpg",
    "w": 500,
    "h": 500,
    "mime": "image/jpeg"
  },
  {
    "pt": "obras/salve-regina",
    "en": "en/works/salve-regina",
    "url": "https://www.studiosb6l.com/assets/Salve_Regina_Symphonia_Misericordiae.png",
    "w": 1040,
    "h": 1300,
    "mime": "image/png"
  }
];
const store = read('music-store.html');
for (const work of works) for (const lang of ['pt','en']) {
  test(work[lang] + ' previews its matching catalog cover', () => {
    const page = read(work[lang] + '/index.html');
    if (work.url.startsWith('https://www.studiosb6l.com/')) {
      assert.ok(page.includes('src="' + new URL(work.url).pathname + '"'));
    } else assert.ok(store.includes(work.url));
    const rx = lang==='pt' && work.pt==='obras/romeo-e-julieta';
    const expected=rx?{...work,url:'https://www.studiosb6l.com/assets/romeo-analysis-share.jpg',w:1200,h:630}
      :work.localUrl?{...work,url:work.localUrl,w:400,h:400}:work;
    if(rx)assert.ok(page.includes('src="'+new URL(work.localUrl).pathname+'"'));
    assert.deepEqual([...page.matchAll(/<meta property="og:image" content="([^"]+)">/g)].map(m=>m[1]), [expected.url]);
    for (const key of ['width','height']) assert.ok(page.includes('property="og:image:'+key+'" content="'+expected[key==='width'?'w':'h']+'"'));
    assert.ok(page.includes('property="og:image:type" content="'+expected.mime+'"'));
    assert.ok(page.includes('property="og:image:alt" content="'+(lang==='pt'?'Capa oficial':'Official artwork')));
    assert.ok(page.includes('name="twitter:image" content="'+expected.url+'"'));
    assert.ok(page.includes('property="og:url" content="https://www.studiosb6l.com/'+work[lang]+'/"'));
  });
}
