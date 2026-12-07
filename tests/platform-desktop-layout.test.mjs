import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const enabled=/src="\/assets\/platform-desktop-layout\.js\?v=1" data-b6l-platform-layout/;
const viewport=/<meta\b(?=[^>]*\bname\s*=\s*["']viewport["'])[^>]*>/i;
function run(script,{width,height,coarse,navigator,search=''}) {
  const meta={content:'width=device-width,initial-scale=1'};
  const attributes=[];
  runInNewContext(script,{URLSearchParams,window:{screen:{width,height},navigator,location:{search},matchMedia:()=>({matches:coarse})},document:{querySelector:()=>meta,documentElement:{setAttribute:name=>attributes.push(name)}}});
  return {meta:meta.content,attributes};
}
test('interior viewport matches the homepage rules including iPad desktop UA and compact opt-out',()=>{
  const inner=read('assets/platform-desktop-layout.js');
  const home=read('index.html').match(/<script id="b6l-home-phone-desktop-view">([\s\S]*?)<\/script>/)[1];
  for(const sample of [
    {width:390,height:844,coarse:true,navigator:{userAgent:'Mozilla/5.0 (iPhone)'}},
    {width:834,height:1194,coarse:false,navigator:{userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:5}},
    {width:800,height:1280,coarse:true,navigator:{userAgent:'Mozilla/5.0 (Android 16)'}},
    {width:1280,height:950,coarse:false,navigator:{userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:0}},
    {width:390,height:844,coarse:true,navigator:{userAgent:'Mozilla/5.0 (iPhone)'},search:'?lang=pt&view=mobile'}
  ]) assert.deepEqual(run(inner,sample),run(home,sample));
});
test('all public HTML with a viewport uses the wide view directly or via the existing generated profile bundle',()=>{
  const files=execFileSync('git',['ls-files','-z','--','*.html'],{cwd:new URL('.',root),encoding:'utf8'}).split('\0').filter(Boolean);
  let profile=0,direct=0;
  assert.match(read('assets/artist-profile-language.js'),/layout\.src='\/assets\/platform-desktop-layout\.js\?v=1'/);
  for(const file of files) {
    if(/^(?:cloudflare|tests|docs|scripts)\//.test(file))continue;
    const html=read(file);
    if(!viewport.test(html))continue;
    if(file==='index.html'){assert.match(html,/b6l-home-phone-desktop-view/);continue;}
    if(html.includes('src="/assets/artist-profile-language.js')){profile++;continue;}
    assert.match(html,enabled,file);direct++;
  }
  assert.ok(direct>=140);
  assert.ok(profile>=10000);
});
