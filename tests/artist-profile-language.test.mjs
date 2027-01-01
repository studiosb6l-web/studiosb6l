import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');
test('retired artist navigation cannot recreate public profiles',()=>{
 assert.equal(exists('assets/artist-profile-language.js'),false);
 for(const p of ['index.html','catalogue.html','assets/home-guided.js','assets/discovery-roles.js'])assert.doesNotMatch(read(p),/\/concertos\/artistas\//,p);
});
