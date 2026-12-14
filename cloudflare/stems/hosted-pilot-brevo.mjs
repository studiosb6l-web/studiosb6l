// Explicitly selected private QA provider. No fallback to production or marketing.
const endpoint='https://api.brevo.com/v3/smtp/email';
const sender='no-reply@studiosb6l.com';
export function createMesaBrevoBinding(env, transport=(...args)=>fetch(...args)){
 const key=env.MESA_QA_BREVO_KEY?.trim(), recipient=env.MESA_QA_VERIFIED_RECIPIENT;
 if(env.MESA_QA_PRIVATE!=='true'||env.MESA_QA_MAIL_PROVIDER!=='brevo'||
    env.MESA_QA_BREVO_FROM!==sender||!recipient||
    !key||!/^[!-~]{20,256}$/.test(key))return null;
 return {async send(message){
  if(message.from!==sender||message.to!==recipient||typeof message.text!=='string'||
     typeof message.subject!=='string')throw Error('QA delivery refused');
  // No campaign or template tracking options, links, or URLs sent to GA.
  // Avoid logging the provider response, which may contain private information.
  const body={sender:{email:sender,name:'STUDIOSB6L'},to:[{email:recipient}],
   subject:message.subject,textContent:message.text};
  const r=await transport(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{'api-key':key,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body)});
  if(r.status!==201||typeof (await r.json())?.messageId!=='string')throw Error('QA delivery not accepted');
 }};
}
