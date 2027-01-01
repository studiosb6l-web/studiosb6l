import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const home=readFileSync('index.html','utf8');

function homeDestination(hash,preferred,query=''){
 const match=home.match(/if\(location\.hash==='\#playlists'\)\{[\s\S]*?\n\}/);
 assert.ok(match);
 let destination;
 runInNewContext(match[0],{URL,preferred,location:{
  hash, href:'https://www.studiosb6l.com/'+query+hash, replace:url=>{destination=url}
 }});
 return destination;
}
test('legacy playlist links preserve each supported language, original parameters and catalogue anchor',()=>{
 for (const lang of ['pt','en','es','fr','de','ja','zh','ar','ru','uk']) {
  assert.equal(homeDestination('#playlists',lang,'?marker=1'),'https://www.studiosb6l.com/catalogue.html?marker=1&lang='+lang+'#playlists');
 }
 assert.equal(homeDestination('#work-3','pt'),undefined);
 assert.equal(homeDestination('#listen','en'),undefined);
});
test('catalogue remains available without the retired artist profile generator',()=>{
 const catalogue=readFileSync('catalogue.html','utf8');
 assert.match(catalogue,/id="catalogue"/);
 assert.doesNotMatch(catalogue,/artist-showcase\.js|href="\/concertos\/artistas\//);
 assert.equal(readFileSync('assets/catalogue-share.js','utf8').includes('artist-profile-language'),false);
});
