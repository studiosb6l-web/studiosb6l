import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ownerPortal} from '../cloudflare/owner-portal.mjs';

test('ambassador shortcut is first in the signed-in administration section only',async()=>{
 const html=await ownerPortal().text();
 const connected=html.indexOf('<section id="connected" class="panel" hidden>');
 const shortcut=html.indexOf('href="/administracao/convites/"');
 assert.ok(connected>=0&&shortcut>connected);
 assert.equal(html.split('href="/administracao/convites/"').length,2);
 assert.ok(shortcut<html.indexOf('href="/administracao/financas/"',connected));
 assert.ok(shortcut<html.indexOf('href="/perfis/revisao/"',connected));
 assert.ok(html.includes('id="ambassador-shortcut-title">Convites de embaixadores</h3>'));
 assert.ok(html.includes('min-height:44px'));
});
test('administrator markup preserves private cache policy and signed script',async()=>{
 const result=ownerPortal(),html=await result.text();
 const [,inline]=html.split('<script>');
 assert.ok(inline);
 const [script]=inline.split('</script>');
 const digest=createHash('sha256').update(script).digest('base64');
 assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.ok(result.headers.get('Content-Security-Policy').includes(`'sha256-${digest}'`));
});
