import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMesaBrevoBinding} from '../cloudflare/stems/hosted-pilot-brevo.mjs';
import {createPilotVerificationService,pilotVerificationUrl} from '../cloudflare/stems/hosted-pilot-email.mjs';
const to='qa@example.org',from='no-reply@studiosb6l.com',token='x'.repeat(43), url=pilotVerificationUrl(token,'pt');
const env={MESA_QA_PRIVATE:'true',MESA_QA_EMAIL_READY:'true',MESA_QA_MAIL_PROVIDER:'brevo',
 MESA_QA_BREVO_FROM:from,MESA_QA_BREVO_KEY:'test-key-not-valid-000000000000',MESA_QA_VERIFIED_RECIPIENT:to};
const call=(service,data={})=>service.fetch(new Request('https://email.internal/verification',{method:'POST',
 body:JSON.stringify({to,verificationUrl:url,expiresInMinutes:30,...data})}));
test('QA confirmation is submitted once, only to the allowlisted inbox via signed domain',async()=>{
 const requests=[];
 const send=createMesaBrevoBinding(env,async(...req)=>{requests.push(req);return Response.json({messageId:'synthetic'},{status:201})});
 const service=createPilotVerificationService({...env,MESA_QA_SENDER:from,MESA_QA_EMAIL:send});
 assert.equal((await call(service,{to:'another@example.org'})).status,403);
 assert.equal((await call(service,{verificationUrl:'https://example.org#verify='+token})).status,403);
 assert.equal(requests.length,0);
 assert.equal((await call(service)).status,202);
 assert.equal(requests.length,1);
 const [p,o]=requests[0], body=JSON.parse(o.body);
 assert.equal(p,'https://api.brevo.com/v3/smtp/email');
 assert.equal(o.redirect,'error');
 assert.deepEqual(body.to,[{email:to}]);
 assert.equal(body.sender.email,from);
 assert.ok(body.textContent.includes(url));
 assert.deepEqual(Object.keys(body),['sender','to','subject','textContent']);
});
test('refuses production flags and provider rejection; failure is not acceptance',async()=>{
 assert.equal(createMesaBrevoBinding({...env,MESA_QA_PRIVATE:'false'}),null);
 assert.equal(createMesaBrevoBinding({...env,MESA_QA_BREVO_FROM:'other@example.org'}),null);
 for(const status of [401,429,503]){
  const send=createMesaBrevoBinding(env,async()=>Response.json({error:'provider test'},{status}));
  const service=createPilotVerificationService({...env,MESA_QA_SENDER:from,MESA_QA_EMAIL:send});
  assert.equal((await call(service)).status,503);
 }
});
