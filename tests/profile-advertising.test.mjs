import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');
test('advertising inventory and loaders are removed from public surfaces',()=>{
 for(const p of ['ads.txt','publicidade/','advertising/','assets/profile-advertising.json','cloudflare/interest-advertising-policy.mjs'])assert.equal(exists(p),false,p);
 for(const p of ['index.html','catalogue.html','music-store.html'])assert.doesNotMatch(read(p),/google-adsense-account|adsbygoogle|googlesyndication/i,p);
});
