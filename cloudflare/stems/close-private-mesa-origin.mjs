// Fixed rollback target, never a production Worker.
const base='https://api.cloudflare.com/client/v4/accounts/8ada1c4a636906c35b369d4d682f6d4e/workers/scripts/studiosb6l-mesa-ensaio/subdomain';
const response=await fetch(base,{method:'POST',
 headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},
 body:JSON.stringify({enabled:false,previews_enabled:false}),redirect:'error',signal:AbortSignal.timeout(15000)});
if(!response.ok||!(await response.json()).success)throw Error('Isolated URL rollback must be checked in Cloudflare');
console.log('Closed the isolated gateway URL after a failed safety check.');
