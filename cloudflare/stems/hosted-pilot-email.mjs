// Separate from the production mail adapter. Use only from the private Mesa
// gateway, with an isolated sender and one explicitly verified test recipient.
export const MESA_PILOT_ORIGIN='https://studiosb6l-mesa-ensaio.studiosb6l.workers.dev';
const address=/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
export function pilotVerificationUrl(token,locale){
 if(!tokenPattern.test(token)||!['pt','en'].includes(locale))return null;
 const url=new URL('/conta/',MESA_PILOT_ORIGIN);
 url.search=new URLSearchParams({tipo:'visitor',flow:'stems_trial',lang:locale});
 url.hash='verify='+token;
 return url.href;
}
export function createPilotVerificationService(env){
 const to=env.MESA_QA_VERIFIED_RECIPIENT,from=env.MESA_QA_SENDER;
 const send=env.MESA_QA_EMAIL;
 if(env.MESA_QA_PRIVATE!=='true'||env.MESA_QA_EMAIL_READY!=='true'||!address.test(to??'')||!address.test(from??'')||
    to.toLowerCase()===from.toLowerCase()||typeof send?.send!=='function')return null;
 return {async fetch(r){
   if(r.method!=='POST'||r.url!=='https://email.internal/verification')return new Response(null,{status:404});
   try{
    const d=await r.json();
    if(typeof d?.to!=='string'||d.to.toLowerCase()!==to.toLowerCase()||
       typeof d.verificationUrl!=='string'||d.expiresInMinutes!==30)return new Response(null,{status:403});
    const url=new URL(d.verificationUrl);
    const token=url.hash.slice('#verify='.length);
    const expected=pilotVerificationUrl(token,url.searchParams.get('lang'));
    if(!expected||url.href!==expected)return new Response(null,{status:403});
    await send.send({from,to,subject:'Confirmação do ensaio privado da Mesa · STUDIOSB6L',
     text:'Confirma o email da tua conta de ensaio da Mesa neste endereço:\n'+expected+
     '\n\nA ligação expira em 30 minutos. É um ensaio privado e sem cobranças. Se não pediste esta conta, ignora a mensagem.'});
    return new Response(null,{status:202});
   }catch{return new Response(null,{status:503});}
 }};
}
