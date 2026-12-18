import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const home=readFileSync('index.html','utf8');
const asset=readFileSync('assets/artist-profile-language.js','utf8');
const template=readFileSync('scripts/build_artist_directory.py','utf8');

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
test('existing artist pages get a localized internal link while other pages remain unchanged',()=>{
 const [,script]=asset.split('/* Migrate existing profile links without regenerating the artist directory. */');
 assert.ok(script);
 const link={href:'/#playlists'},root={lang:'pt'};
 let languageChanged;
 const document={readyState:'complete',documentElement:root,querySelectorAll:s=>{
  assert.equal(s,'a[href="/#playlists"],a[data-b6l-catalogue-playlists]');
  return [link];
 }};
 const MutationObserver=class{constructor(cb){languageChanged=cb}observe(target){assert.equal(target,root)}};
 runInNewContext(script,{document,MutationObserver,location:{pathname:'/concertos/artistas/the-fuzztones-q83626/'}});
 assert.equal(link.href,'/catalogue.html?lang=pt#playlists');
 root.lang='fr';languageChanged();assert.equal(link.href,'/catalogue.html?lang=fr#playlists');
 root.lang='ar';languageChanged();assert.equal(link.href,'/catalogue.html?lang=ar#playlists');
 root.lang='zh-Hans';languageChanged();assert.equal(link.href,'/catalogue.html?lang=zh#playlists');
 link.href='/unchanged';
 runInNewContext(script,{document,MutationObserver,location:{pathname:'/concertos/artistas/'}});
 assert.equal(link.href,'/unchanged');
});
test('new generated profiles have a working href even before scripts load',()=>{
 assert.ok(template.includes('data-b6l-catalogue-playlists href="/catalogue.html?lang=pt#playlists"'));
 assert.ok(!template.includes('href="/#playlists"'));
});
