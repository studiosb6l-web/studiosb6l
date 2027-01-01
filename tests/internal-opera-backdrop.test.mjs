import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const direct=s=>/href="\/assets\/internal-opera-backdrop\.css(?:\?[^"]*)?"/.test(s);
const editor=s=>/href="\/?assets\/editorial-pages\.css/.test(s);
const artist=s=>/src="\/assets\/artist-profile-language\.js"/.test(s);
const home=/^index\.html$/;
const files=(dir='',result=[])=>{
 for(const x of readdirSync(new URL(dir?dir+'/':'.',root),{withFileTypes:true})){
  if(x.name.startsWith('.')||['node_modules','cloudflare','tests','_site'].includes(x.name))continue;
  const path=dir?dir+'/'+x.name:x.name;
  if(x.isDirectory())files(path,result);
  else if(x.name.endsWith('.html'))result.push(path);
 }
 return result;
};
test('public inner HTML receives the shared opera photograph and the main page uses a separate still theatre backdrop',()=>{
 const asset=read('assets/internal-opera-backdrop.css');
 assert.match(asset,/\/assets\/raiox-opera-house\.webp/);
 assert.match(asset,/forced-colors: active/);
 assert.match(asset,/pointer-events: none/);
 assert.match(read('assets/editorial-pages.css'),/^@import url\("\/assets\/internal-opera-backdrop.css(?:\?[^"]*)?"\)/);
 assert.match(read('assets/artist-profile-language.js'),/\/assets\/internal-opera-backdrop\.css/);
 let count=0;
 const retired=new Set(['concertos/artistas/index.html', 'oportunidades/index.html', 'oportunidades/pt/index.html', 'oportunidades/musica/index.html', 'oportunidades/musica/pt/index.html', 'oportunidades/ofertas/index.html']);
 for(const p of files()){
  const source=read(p);
  if(retired.has(p)){
   assert.match(source,/<meta name="robots" content="noindex,follow">/,p);
   assert.doesNotMatch(source,/<form\b|<article\b/i,p);continue;
  }
  if(home.test(p)){
   assert.ok(!direct(source)&&!editor(source)&&!artist(source),p);
   assert.match(source, /class="b6l-theatre-backdrop"/);
   assert.match(source, /arrival\/door\.js/);
   continue;
  }
  if(/^google[0-9a-f]+\.html$/.test(p)||/<meta\b[^>]*http-equiv=["']?refresh/i.test(source))continue;
  if(p==='verificar-selo.html'){
   // The verifier has a self-contained high-contrast interface and its own layout loader.
   assert.match(source,/data-b6l-platform-layout/);
   assert.match(source,/color-scheme:dark/);
   assert.match(source,/<output[^>]*aria-live="polite"/);
   continue;
  }
  if(p==='contacto/index.html'){
   // The compact contact entry has its own responsive, high-contrast surface.
   assert.match(source, /<link rel="canonical" href="https:\/\/www\.studiosb6l\.com\/contacto\/">/);
   assert.match(source, /background:#0b1525;color:#f5f0e5/);
   assert.match(source, /section\{[^}]*background:#142238/);
   continue;
  }
  assert.ok(direct(source)||editor(source)||artist(source),p);count++;
 }
 assert.ok(count>100);
});
