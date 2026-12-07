const PHOTO='https://www.studiosb6l.com/assets/raiox-opera-house.webp';
const THEATRE_STYLE='body{isolation:isolate;min-block-size:100vh}body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,#07101f72,#09132391 54%,#061020ad),url("'+PHOTO+'") center 66%/cover no-repeat}@media(prefers-contrast:more){body::before{background-image:linear-gradient(#060e1dd9,#060e1ded),url("'+PHOTO+'")}}@media(forced-colors:active),print{body::before{display:none}}';
const STYLE_SOURCE="'sha256-QswybjUIh1F1N2hgz4PVCJPTm2aJ1Cg0/jvmKU6hMAY='";
const VIEWPORT=/<meta\b(?=[^>]*\bname\s*=\s*(["'])viewport\1)[^>]*>/i;
function addSource(policy,category,source,{inline=false}={}) {
  const segments=policy.split(';');
  const indexFor=(name)=>segments.findIndex(d=>d.trim().split(/\s+/)[0].toLowerCase()===name);
  const preferred=category==='style-src'&&indexFor('style-src-elem')!==-1?'style-src-elem':category;
  const index=indexFor(preferred);
  const inherited=index===-1?indexFor('default-src'):index;
  if(inherited===-1)return policy;
  const values=segments[inherited].trim().split(/\s+/).slice(1);
  // A hash in a directive with unsafe-inline would disable its existing inline
  // styles. Do not change that policy if the spelling already allows the style.
  if(values.includes(source)||inline&&values.includes("'unsafe-inline'")&&!values.some(x=>/^'(?:sha256|sha384|sha512|nonce)-/.test(x)))return policy;
  const amended=preferred+' '+[...values.filter(x=>x!=="'none'"),source].join(' ');
  if(index===-1)segments.push(' '+amended);
  else segments[index]=(segments[index].match(/^\s*/)?.[0]??'')+amended;
  return segments.join(';');
}
export async function platformDesktopHtml(request,response) {
  if(request.method!=='GET'||response.status!==200||
      !/^text\/html(?:\s*;|$)/i.test(response.headers.get('Content-Type')??'')||
      response.headers.has('Content-Disposition')||response.headers.has('Content-Encoding')) return response;
  try {
    let source=await response.clone().text();
    const viewport=VIEWPORT.exec(source);
    if(!viewport||viewport.index>8192||!/\bcontent\s*=\s*(["'])[^"']*\1/i.test(viewport[0])||
        source.includes('data-b6l-worker-desktop-layout'))return response;
    const compact=new URL(request.url).searchParams.get('view')==='mobile';
    const meta=compact?viewport[0]:viewport[0].replace(/\bcontent\s*=\s*(["'])[^"']*\1/i,'content="width=1440"');
    const headers=new Headers(response.headers);
    const csp=headers.get('Content-Security-Policy');
    // Keep multi-policy or embedded security configurations intact.
    const addPhoto=!(csp?.includes(',')||/http-equiv\s*=\s*["']content-security-policy/i.test(source.slice(0,8192)));
    if(addPhoto&&csp){
      headers.set('Content-Security-Policy',addSource(addSource(csp,'style-src',STYLE_SOURCE,{inline:true}),'img-src',PHOTO));
    }
    source=source.slice(0,viewport.index)+meta+(addPhoto?'<style data-b6l-worker-desktop-layout>'+THEATRE_STYLE+'</style>':'')+source.slice(viewport.index+viewport[0].length);
    headers.delete('Content-Length');headers.delete('ETag');headers.delete('Content-MD5');
    return new Response(source,{status:response.status,statusText:response.statusText,headers});
  }catch{return response;}
}
