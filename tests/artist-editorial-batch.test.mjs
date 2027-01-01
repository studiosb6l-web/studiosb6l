import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');
test('no retired artist editorial batches or automatic publication remain',()=>{
 for(const p of ['data/artist-editorial-batch.json','scripts/render_artist_editorial_batch.py','.github/workflows/publish-artist-sitemap.yml'])assert.equal(exists(p),false,p);
 assert.doesNotMatch(read('.github/workflows/build-artists.yml'),/git push|apply-editorial-hold/);
});
