import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');
test('no obsolete artist pilot or generated public inventory remains',()=>{
 for(const p of ['data/artist-editorial-pilot.json','scripts/apply_artist_editorial_pilot.py','assets/artist-showcase.json'])assert.equal(exists(p),false,p);
 assert.doesNotMatch(read('catalogue.html'),/artist-showcase\.js|id="artist-window"|href="\/concertos\/artistas\//);
});
