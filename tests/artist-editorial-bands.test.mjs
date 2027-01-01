import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');
test('retired editorial artist pages and their renderer cannot be published',()=>{
 for(const p of ['concertos/artistas/','scripts/build_artist_directory.py','scripts/render_artist_editorial_bands.py','sitemap-artistas.xml'])assert.equal(exists(p),false,p);
 assert.doesNotMatch(read('sitemap.xml'),/\/concertos\/artistas\//);
});
