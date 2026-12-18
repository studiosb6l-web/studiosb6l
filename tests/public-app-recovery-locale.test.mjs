import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const locales = ['ar','de','en','es','fr','ja','pt','ru','uk','zh'];

test('secondary app landing retains the existing install, Android link and native share actions',()=>{
 const page=read('app.html'), script=read('assets/app-landing-language.js');
 assert.match(page,/manifest\.webmanifest/);
 assert.match(page,/navigator\.serviceWorker\.register\('\/service-worker\.js'\)/);
 assert.match(page,/addEventListener\('beforeinstallprompt'/);
 assert.match(page,/deferredPrompt\.prompt\(\)/);
 assert.match(page,/navigator\.share\(data\)/);
 assert.match(page,/href="#ios-guide"/);
 assert.match(page,/assets\/app-landing-language\.js/);
 const dictionary=JSON.parse(script.match(/const rows = ([\s\S]+?);\n/)[1]);
 assert.deepEqual([...Object.keys(dictionary),'pt'].sort(),locales);
 for(const row of Object.values(dictionary))assert.ok(row.length===19&&row.every(s=>typeof s==='string'&&s.length));
 assert.match(script,/root\.dir = locale === 'ar' \? 'rtl' : 'ltr'/);
});

test('public recovery keeps safe internal destinations and labels across ten languages',()=>{
 const page=read('404.html'),script=read('assets/public-recovery-language.js');
 assert.ok(['href="/conta/"','href="/rede/"','href="/"','name="robots" content="noindex"'].every(part=>page.includes(part)));
 assert.match(page,/assets\/public-recovery-language\.js/);
 assert.deepEqual([...script.matchAll(/^  (\w\w):\[/gm)].map(m=>m[1]).sort(),locales);
 assert.match(script,/new URL\('\/conta\/',location\.origin\)/);
 assert.match(script,/redirect\.searchParams\.set\('recover',location\.pathname\)/);
 assert.match(script,/redirect\.searchParams\.set\('lang',locale\)/);
 assert.match(script,/locale === 'ar' \? 'rtl' : 'ltr'/);
});
