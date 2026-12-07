import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const page = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('streaming links are direct and scoped to verified shop tracks', () => {
  const html = page('music-store.html');
  const js = html.match(/function validSpotifyTrackId[\s\S]*?(?=\nfor \(const track of tracks\))/)[0];
  const tracks = JSON.parse(html.match(/const tracks = (\[.*?\]);\s*const copy/s)[1]);
  const result = runInNewContext(js + '\nJSON.stringify([verifiedStreamingTracks, verifiedTidalTracks, streamingDestinations({id:"GZDO4",spotifyId:"4dzJt3a2TIlcoZKhnzgX5E"}),streamingDestinations({id:"TV0KW"})])');
  const [verified, tidal, links, unmatched] = JSON.parse(result);
  assert.ok(Object.keys(verified).every(id => tracks.some(t => t.id === id)));
  assert.ok(Object.keys(tidal).every(id => Object.hasOwn(verified, id)));
  assert.ok(Object.values(tidal).every(id => /^[0-9]{6,12}$/.test(id)));
  assert.deepEqual(links, [['Amazon Music','https://music.amazon.com/tracks/B0HK2N5NP3'],['YouTube Music','https://music.youtube.com/watch?v=Cwife9n3aW4'],['YouTube','https://www.youtube.com/watch?v=Cwife9n3aW4'],['TIDAL','https://listen.tidal.com/track/561707210']]);
  assert.deepEqual(unmatched, []);
});
test('Magic World album destinations appear alongside its original player', () => {
  for (const path of ['index.html','catalogue.html']) {
    const card = page(path).match(/id="b6l-magic-playlist"[\s\S]*?<\/article>/)[0];
    for (const url of ['soundcloud.com/banda6latinos/sets/b6l-2-magic-magic-world','music.amazon.com/albums/B0H9D8XLKV','open.spotify.com/album/1xfF72idDsrmykdEsOE5xo','music.youtube.com/playlist?list=OLAK5uy_l7fDb1PrHzmvijOnYOPUrQ14VbIi2KZr4','www.youtube.com/playlist?list=OLAK5uy_l7fDb1PrHzmvijOnYOPUrQ14VbIi2KZr4']) assert.ok(card.includes(url));
  }
});
