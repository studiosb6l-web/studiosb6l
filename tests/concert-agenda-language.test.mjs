import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const exists=p=>existsSync(new URL(p,root));
const read=p=>readFileSync(new URL(p,root),'utf8');

test('concert ticket advertising and affiliate catalogue are retired',()=>{
  const home=read('index.html'),page=read('concertos/index.html');
  assert.match(page,/A listagem de bilhetes e os links comerciais foram retirados/);
  for(const source of [home,page]){
    assert.doesNotMatch(source,/awin1\.com|rel=["']sponsored|adsbygoogle|googlesyndication|ticket-agenda/i);
  }
  assert.equal(exists('assets/ticket-agenda/agenda.js'),false);
  assert.equal(exists('assets/ticket-agenda/data/manifest.json'),false);
});
test('privacy notice says there are no ads or AdSense',()=>{
  assert.match(read('privacy.html'),/não apresenta anúncios nem utiliza Google AdSense/i);
});
