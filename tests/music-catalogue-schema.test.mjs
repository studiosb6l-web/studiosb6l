import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const read = f => readFileSync(new URL('../'+f, import.meta.url), 'utf8');
const schema = (s, id) => JSON.parse(s.match(new RegExp('<script type="application/ld\\+json" id="'+id+'">([\\s\\S]*?)</script>'))[1]);
const base='https://www.studiosb6l.com';
test('selected catalogue albums point to their visible BANDA 6 LATINOS releases',()=>{
  const html=read('catalogue.html');
  const list=schema(html,'b6l-release-list-schema');
  assert.equal(list['@type'],'ItemList');
  assert.equal(list.itemListElement.length,5);
  for(const [index,{position,item}] of list.itemListElement.entries()){
    assert.equal(position,index+1);
    assert.equal(item['@type'],'MusicAlbum');
    assert.equal(item.byArtist['@id'],base+'/#musicgroup');
    assert.ok(html.includes('href="'+item.sameAs+'"'));
    assert.ok(html.includes('<h4>'+item.name+'</h4>'));
    assert.equal(item.offers,undefined);
  }
});
test('selected store recording markup agrees with preview titles, tracks and duration',()=>{
  const html=read('music-store.html');
  const list=schema(html,'b6l-recording-list-schema');
  const tracks=JSON.parse(html.match(/const tracks = (\[[\s\S]*?\]);/)[1]);
  assert.equal(new Set(list.itemListElement.map(x=>x.item['@id'])).size,4);
  for(const [i,{item,position}] of list.itemListElement.entries()){
    assert.equal(position,i+1);
    assert.equal(item['@type'],'MusicRecording');
    assert.equal(item.name,tracks[i].title);
    assert.equal(item.sameAs,tracks[i].sound);
    const [m,s]=tracks[i].format.split(' · ').at(-1).split(':').map(Number);
    assert.equal(item.duration,'PT'+m+'M'+s+'S');
    assert.equal(item.offers,undefined);
    assert.equal(item.isrcCode,undefined);
  }
});
