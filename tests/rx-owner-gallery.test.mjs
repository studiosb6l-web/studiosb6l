import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
const works=[['theatrical-vicious-circle','Theatrical Vicious Circle',186.804,18,168],['the-sentence','The Sentence',272.682,16,200],['before-forever','Before Forever',322.624,12,216],['the-brothers-betrayal','The Brother’s Betrayal',317.055,24,300],['the-ring-of-destiny','The Ring of Destiny',181.205,12,108],['moyo-wa-afrika','Moyo Wa Afrika',245.973,36,192],['kingdom-of-ash-and-stone','Kingdom of Ash and Stone',233.066,0,168],['realm-of-poseidon','Realm of Poseidon',242.495,12,156],['return-to-atlantis','Return to Atlantis',220.053,12,204],['romeu-e-julieta-ato-iv-cena-ii','Romeu e Julieta: Ato IV, Cena II',232.469,24,168,'act-iv-scene-ii']];
const home=file('index.html','utf8');
const promo=home.split('id="b6l-listening-lab"')[1].split('</aside>')[0];
const gallery=file('raio-x/index.html','utf8').split('<ul class="rx-home-grid">')[1].split('</ul>')[0];
test('the homepage names eight charts and sends users to the separate guide',()=>{
 assert.ok(promo.includes('STUDIOSB6L - RAIO-X'));
 const charts=[...promo.matchAll(/<li data-rx-copy="([^"]+)">([^<]+)<\/li>/g)].map(([,key,label])=>[key,label]);
 assert.deepEqual(charts,[
  ['wave','Waveform'],['guide','Listening guide'],['level','Sound level'],['spectrum','Frequency spectrum'],
  ['spectrogram','Spectrogram'],['dynamics','Dynamics'],['balance','Stereo balance'],['pulse','Pulse']
 ]);
 assert.doesNotMatch(promo,/class="rx-home-card"|href="\/obras\//);
 for(const [,title] of works)assert.ok(!promo.includes(title));
 const links=[...promo.matchAll(/<a id="b6l-guide-explore" href="([^"]+)" data-b6l-guide="explorar"/g)].map(([,href])=>href);
 assert.deepEqual(links,['/guias-estudio/explorar/']);
});
test('the separate catalogue lists distinct analyzed recordings',()=>{
 const links=[...gallery.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(links.length>=11);assert.equal(new Set(links).size,links.length);
 assert.ok(links.includes('/obras/romeo-e-julieta/#listen'));
 for(const [slug] of works)assert.ok(links.includes('/obras/'+slug+'/#listen'));
});
for(const [slug,title,expected,startA,startB,publicSlug=slug] of works)test(title+' uses its own playback and analysis',()=>{
 const page=file('obras/'+slug+'/index.html','utf8');
 const data=JSON.parse(file('assets/'+slug+'-rx-data.json','utf8'));
 assert.ok(Math.abs(data.duration-expected)<.002);
 assert.equal(Buffer.from(data.frames,'base64').length%37,0);
 assert.equal([...page.matchAll(/<canvas /g)].length,11);
 assert.deepEqual([...page.matchAll(/data-rx-clip="(\d+)"/g)].map(m=>Number(m[1])),[startA,startB]);
 assert.ok(page.includes('https://soundcloud.com/banda6latinos/'+publicSlug));
 assert.ok(page.includes('https%3A%2F%2Fwww.studiosb6l.com%2Fobras%2F'+slug+'%2F'));
 assert.ok(page.includes('/assets/'+slug+'-rx-share.jpg'));
 assert.ok(file('sitemap.xml','utf8').includes('https://www.studiosb6l.com/obras/'+slug+'/'));
 assert.doesNotMatch(page,/drive\.google|data:audio|\.wav["']/i);
});
