import test from 'node:test';
import assert from 'node:assert/strict';
import {MESA_PILOT_ORIGIN,pilotVerificationUrl,createPilotVerificationService} from '../cloudflare/stems/hosted-pilot-email.mjs';
const qa={MESA_QA_PRIVATE:'true',MESA_QA_EMAIL_READY:'true',MESA_QA_VERIFIED_RECIPIENT:'test@example.org',MESA_QA_SENDER:'mesa@example.org'};
const token='A'.repeat(43),link=pilotVerificationUrl(token,'pt');
const call=(verificationUrl=link,to='test@example.org',expiresInMinutes=30)=>new Request('https://email.internal/verification',{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({verificationUrl,to,expiresInMinutes})});
test('pilot builds a fixed, isolated confirmation URL, never a production or request-derived link',()=>{
 assert.equal(link,MESA_PILOT_ORIGIN+'/conta/?tipo=visitor&flow=stems_trial&lang=pt#verify='+token);
 assert.equal(pilotVerificationUrl(token,'https://elsewhere.invalid'),null);
 assert.equal(pilotVerificationUrl('too-short','en'),null);
});
test('pilot email binding is off by default and sends only to its single configured inbox',async()=>{
 const received=[];
 const env={...qa,MESA_QA_EMAIL:{send:async m=>received.push(m)}};
 assert.equal(createPilotVerificationService({...env,MESA_QA_PRIVATE:'false'}),null);
 assert.equal(createPilotVerificationService({...env,MESA_QA_EMAIL_READY:'false'}),null);
 const adapter=createPilotVerificationService(env);
 for(const bad of [call(link,'other@example.org'),call(link,'test@example.org',60),
  call(link.replace(MESA_PILOT_ORIGIN,'https://www.studiosb6l.com')),call(link+'x'),
  call(link.replace('#verify=', '&next=https://example.org#verify='))]){
  assert.equal((await adapter.fetch(bad)).status,403);
 }
 assert.equal(received.length,0);
 assert.equal((await adapter.fetch(call())).status,202);
 assert.equal(received.length,1);
 assert.equal(received[0].to,qa.MESA_QA_VERIFIED_RECIPIENT);
 assert.match(received[0].text,/sem cobranças/);
 assert.ok(received[0].text.includes(link));
});
