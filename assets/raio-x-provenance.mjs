const box=document.getElementById('b6l-provenance-verifier');
const service=location.origin==='https://www.studiosb6l.com'
 ?'https://studiosb6l-artists-api.studiosb6l.workers.dev':location.origin;
if(box)void import('./provenance-client.mjs')
 .then(({mountVerifier})=>mountVerifier(box,service)).catch(()=>{});
