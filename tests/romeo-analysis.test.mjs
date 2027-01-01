import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
const work=file('obras/romeo-e-julieta/index.html','utf8');
test('the eight existing and three studio panels, master metrics and canonical share are present',()=>{
 assert.equal([...work.matchAll(/<canvas /g)].length,11);
 assert.match(work,/−9,0 LUFS/);assert.match(work,/−0,3 dBTP/);assert.match(work,/11,8 LU/);
 const share=[...work.matchAll(/<a [^>]+href="([^"]+)"[^>]*>/g)].map(m=>m[1]).find(h=>h.startsWith('https://www.facebook.com/'));
 assert.ok(share);
 const parsed=new URL(share);
 assert.equal(parsed.origin,'https://www.facebook.com');
 assert.equal(parsed.pathname,'/sharer/sharer.php');
 assert.equal(parsed.searchParams.get('u'),'https://www.studiosb6l.com/obras/romeo-e-julieta/');
 assert.match(work,/class="rx-cover"/);
 assert.equal((work.match(/data-rx-clip=/g)??[]).length,2);
 assert.match(work,/property="og:image" content="https:\/\/www.studiosb6l.com\/assets\/romeo-analysis-share.jpg"/);
 assert.doesNotMatch(work,/drive.google|data:audio|\.wav["']/i);
});
test('lightweight sound data matches source duration and supplies all 32 bands',()=>{
 const data=JSON.parse(file('assets/romeo-analysis-data.json','utf8'));
 const frames=Buffer.from(data.frames,'base64');
 assert.equal(frames.length%37,0);
 assert.ok(Math.abs(frames.length/37/5-data.duration)<0.2);
 assert.ok(Math.abs(data.duration-298.709333)<0.001);
 assert.equal(data.sections.length,5);
 assert.equal(Buffer.from(data.wave,'base64').length,560);
 assert.ok(new Set(frames).size>50);
});
test('homepage discovery links to the English-default public Raio-X guide',()=>{
 const home=file('index.html','utf8');
 assert.match(home,/id="b6l-listening-lab"/);
 const discovery=home.split('id="b6l-listening-lab"')[1].split('</aside>')[0];
 assert.match(discovery,/<a id="b6l-guide-explore" href="\/guias-estudio\/explorar\/" data-b6l-guide="explorar">Explore Raio-X<\/a>/);
 assert.ok(home.indexOf('id="b6l-studio-promo"')<home.indexOf('id="b6l-listening-lab"'));
 assert.ok(home.includes('id="b6l-own-audio" href="/guias-estudio/analisar/"'));
});
