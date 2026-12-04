import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
const works=[['theatrical-vicious-circle','Theatrical Vicious Circle',186.804,18,168],['the-sentence','The Sentence',272.682,16,200],['before-forever','Before Forever',322.624,12,216],['the-brothers-betrayal','The Brother’s Betrayal',317.055,24,300]];
const home=file('index.html','utf8');
const gallery=home.split('id="b6l-listening-lab"')[1].split('</aside>')[0];
test('the homepage lists only five distinct analyzed recordings',()=>{
 const links=[...gallery.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(links.length,5);assert.equal(new Set(links).size,5);
 assert.ok(links.includes('/obras/romeo-e-julieta/#listen'));
 for(const [slug] of works)assert.ok(links.includes('/obras/'+slug+'/#listen'));
});
for(const [slug,title,expected,startA,startB] of works)test(title+' uses its own playback and analysis',()=>{
 const page=file('obras/'+slug+'/index.html','utf8');
 const data=JSON.parse(file('assets/'+slug+'-rx-data.json','utf8'));
 assert.ok(Math.abs(data.duration-expected)<.002);
 assert.equal(Buffer.from(data.frames,'base64').length%37,0);
 assert.equal([...page.matchAll(/<canvas /g)].length,8);
 assert.deepEqual([...page.matchAll(/data-rx-clip="(\d+)"/g)].map(m=>Number(m[1])),[startA,startB]);
 assert.ok(page.includes('https://soundcloud.com/banda6latinos/'+slug));
 assert.ok(page.includes('https%3A%2F%2Fwww.studiosb6l.com%2Fobras%2F'+slug+'%2F'));
 assert.ok(page.includes('/assets/'+slug+'-rx-share.jpg'));
 assert.ok(file('sitemap.xml','utf8').includes('https://www.studiosb6l.com/obras/'+slug+'/'));
 assert.doesNotMatch(page,/drive\.google|data:audio|\.wav["']/i);
});
