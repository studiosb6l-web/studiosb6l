const box=document.getElementById('b6l-provenance-verifier');
if(box)void import('/provenance-client.mjs').then(({mountVerifier})=>mountVerifier(box)).catch(()=>{});
