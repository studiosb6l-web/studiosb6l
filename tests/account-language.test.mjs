import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from '../cloudflare/artists-api-entry.mjs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
const request=(path,headers={})=>new Request(ACCOUNT_ORIGIN+path,{headers});
const page=async(path,headers)=>{const response=await worker.fetch(request(path,headers));return {response,html:await response.text()};};
test('account defaults to English with an accessible language selector',async()=>{
 const {response,html}=await page('/conta/');
 assert.equal(response.status,200);assert.match(html,/<html lang="en">/);
 assert.match(html,/<h1>Account sign-in<\/h1>/);assert.match(html,/<label for="password">Password<\/label>/);
 assert.match(html,/<select id="account-lang" name="lang"/);assert.match(html,/value="en" selected>English/);
 assert.equal(response.headers.get('Set-Cookie'),null);
 const csp=response.headers.get('Content-Security-Policy');
 for(const m of html.matchAll(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/g)){
  assert.ok(csp.includes("'nonce-"+m[1]+"'"));new vm.Script(m[2]);
 }
});
test('explicit Portuguese is remembered, explicit selection overrides cookie',async()=>{
 const pt=await page('/conta/?lang=pt&flow=mesa-trial&area=composer');
 assert.match(pt.html,/<html lang="pt">/);assert.match(pt.html,/<h1>Acesso à conta<\/h1>/);
 assert.match(pt.html,/value="pt" selected>Português/);assert.match(pt.html,/name="flow" value="mesa-trial"/);
 assert.match(pt.html,/name="area" value="composer"/);
 assert.match(pt.response.headers.get('Set-Cookie'),/b6l_account_lang=pt; Path=\/conta;.*Secure; HttpOnly; SameSite=Lax/);
 const remembered=await page('/conta/',{Cookie:'b6l_account_lang=pt'});assert.match(remembered.html,/<html lang="pt">/);
 const en=await page('/conta/?lang=en',{Cookie:'b6l_account_lang=pt'});assert.match(en.html,/<html lang="en">/);
});
test('unknown language and unsafe query values do not enter markup',async()=>{
 const {html,response}=await page('/conta/?lang=xx&area=%22%3E%3Cscript%3E',{Cookie:'b6l_account_lang=xx'});
 assert.match(html,/<html lang="en">/);assert.doesNotMatch(html,/<script>/);assert.equal(response.headers.get('Set-Cookie'),null);
});
