import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ACCOUNT_ORIGIN, WEBSITE_ORIGIN } from '../cloudflare/auth-origins.mjs';
import { vocalistOpportunities, VOCALIST_OPPORTUNITIES, VOCALIST_APPLICATIONS, LEGACY_APPLICATION, publicOpportunityIds } from '../cloudflare/vocalist-opportunities.mjs';
import { validatePublicFeed } from './validate-music-opportunities.mjs';

const base='/oportunidades/ofertas/';
// Public employer listing reviewed individually; never populate this from private destinations.
const confirmedEmployerSources = new Map([
 ['curadoria-hk-marriott-hot', {
  name:'Marriott Careers',
  url:'https://careers.marriott.com/event-coordinator/job/P1-6312384-0',
  verified:'2026-12-20', displayDate:'20/12/2026',
 }],
 ['curadoria-derby-aud', {
  name:"Derby Theatre", url:"https://derbytheatre.co.uk/job/sound-technician-2/",
  verified:'2026-12-21', displayDate:'21/12/2026', directions:true,
 }],
 ['curadoria-eto-cond', {
  name:"English Touring Opera", url:"https://englishtouringopera.org.uk/about-eto/jobs/current-vacancies/music-director/",
  verified:'2026-12-21', displayDate:'21/12/2026', directions:true,
 }],
 ['curadoria-jundiai', {
  name:"Prefeitura de Jundiaí", url:"https://jundiai.sp.gov.br/noticias/2026/12/10/prazo-de-inscricoes-para-o-nucleo-profissional-do-coral-municipal-de-jundiai-e-prorrogado-ate-7-de-janeiro/",
  verified:'2026-12-21', displayDate:'21/12/2026', directions:true,
 }],
 ['curadoria-strasbourg-db', {
  name:"Orchestre philharmonique de Strasbourg", url:"https://philharmonique.strasbourg.eu/-/contrebasse-solo",
  verified:'2026-12-21', displayDate:'21/12/2026', directions:true,
 }],
]);
const sectionRE=/<section id="([a-z]+)"><h2>(.*?)<\/h2>([\s\S]*?)<\/section>/g;
const articleRE=/<article data-expires="([^"]+)"[^>]*>[\s\S]*?<\/article>/g;
const entity={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"};
const plain=s=>s.replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|#39);/g,x=>entity[x]);
const enc=s=>String(s??'').replace(/[&<>"']/g,x=>Object.keys(entity).find(k=>entity[k]===x));
const trim=s=>String(s??'').trim();
const flag=code=>/^[A-Z]{2}$/.test(code??'')?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0))):'';
const location=(city,country,code)=>[flag(code),[trim(city),trim(country)].filter(Boolean).join(' · ')].filter(Boolean).join(' ');
const json=(root,path)=>JSON.parse(readFileSync(join(root,path),'utf8'));
const blockers=/(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2})/i;
const words=s=>{const x=trim(s);if(blockers.test(x))throw Error('External contact or destination in public metadata');return x;};
function parseCards(page){
 return [...page.matchAll(sectionRE)].flatMap(([,section,category,body])=>[...body.matchAll(articleRE)].map(([article,expires])=>{
  const field=(tag,cls)=>plain(article.match(new RegExp(`<${tag} class="${cls}">([\\s\\S]*?)<\\/${tag}>`))?.[1]??'');
  const title=words(field('h3','job-title')), place=words(field('p','location')), detail=words(field('p','details')), date=words(field('p','deadline'));
  if(!title||!place||!Number.isFinite(Date.parse(expires)))throw Error('Invalid curated record');
  return {section,category:words(plain(category)),article,expires,title,place,detail,date};
 }));
}
const curatedSlug=x=>'curadoria-'+x.id;
const feedSlug=x=>x.id;
const datePT=s=>s.split(' / ').at(-1).replace(/^No deadline stated$/,'Prazo não indicado').replace(/^Immediate opening; no deadline stated$/,'Entrada imediata; prazo não indicado').replace(/^Start: as soon as possible$/,'Início: o mais breve possível').replace(/^Event:/,'Evento:').replace(/^Auditions:/,'Audições:').replace(/, or when filled$/,' ou até preencher a vaga').replace(/as listed$/,'segundo o anúncio');
const pathFor=x=>base+x.slug+'/';
function layout({title,description,path,expires,archive=false,body}){
 const absolute=WEBSITE_ORIGIN+path;
 const robots=archive?'noindex,follow':expires?'index,follow,unavailable_after: '+expires:'index,follow';
 const isDirectory=path===base;
 const directoryAssets=isDirectory?'<script src="/assets/opportunity-index-language.js?v=2" defer></script><script src="/assets/unified-language-picker.js?v=1" defer></script>':'';
 const picker=isDirectory?'<select id="b6l-directory-lang" aria-label="Escolher idioma"><option value="pt">Português</option><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option><option value="de">Deutsch</option><option value="ja">日本語</option><option value="zh">简体中文</option><option value="ar">العربية</option><option value="ru">Русский</option><option value="uk">Українська</option></select>':'';

 return `<!doctype html>
<html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${enc(title)} | STUDIOSB6L</title><meta name="description" content="${enc(description)}"><meta name="robots" content="${enc(robots)}"><link rel="canonical" href="${enc(absolute)}"><meta property="og:type" content="website"><meta property="og:title" content="${enc(title)}"><meta property="og:description" content="${enc(description)}"><meta property="og:url" content="${enc(absolute)}"><link rel="stylesheet" href="/assets/internal-opera-backdrop.css"><link rel="stylesheet" href="/assets/opportunity-permalink.css"><script src="/assets/platform-desktop-layout.js?v=1" data-b6l-platform-layout></script><script src="/assets/opportunity-permalink.js" defer></script>${directoryAssets}</head>
<body><main><nav aria-label="Navegação"${isDirectory?' data-offer-directory-nav':''}><a href="/">STUDIOSB6L</a><a href="${base}"${isDirectory?' data-offer-all':''}>Todas as oportunidades</a>${picker}</nav>${body}</main></body></html>\n`;
}
export function renderOffer(row){
 const dest=new URL(row.cta);
 if(!/^[a-z0-9-]+$/.test(row.slug)||dest.origin!==ACCOUNT_ORIGIN||![VOCALIST_APPLICATIONS,LEGACY_APPLICATION].includes(dest.pathname)||dest.username||dest.password)throw Error('Unexpected public application gateway');
 const external=confirmedEmployerSources.get(row.slug);
 const title=row.title, desc=[row.place,row.category,row.detail].filter(Boolean).join('. ').slice(0,185);
 return layout({title:row.place?`${title} | ${row.place}`:title,description:desc,path:pathFor(row),expires:row.expires,body:`<article data-opportunity-expiry="${enc(row.expires)}">
<p class="eyebrow">${enc(row.category)}</p><p class="location">${enc(row.place)}</p><h1>${enc(title)}</h1>
${row.detail?`<p>${enc(row.detail)}</p>`:''}${external?`<p><strong>Fonte direta:</strong> <a rel="nofollow" href="${enc(external.url)}">${enc(external.name)}</a> · Verificado em <time datetime="${external.verified}">${external.displayDate}</time>.</p>`:row.source?`<p><strong>Fonte:</strong> ${enc(row.source)}</p>`:''}
${row.date?`<p><strong>${row.dated?'Data indicada':'Disponível até'}:</strong> ${enc(row.date)}</p>`:''}
${external?`<div class="apply" data-opportunity-active><p>${external.directions?"Candidatura externa gratuita — segue as instruções da entidade responsável, sem pagamento à STUDIOSB6L.":'Candidatura externa gratuita — feita diretamente no portal do empregador, sem pagamento à STUDIOSB6L.'}</p><a class="cta" rel="nofollow" href="${enc(external.url)}">${external.directions?'Abrir anúncio oficial':'Candidatar-me no portal do empregador'}</a></div>`:`<div class="apply" data-opportunity-active><p>A página de apoio à candidatura da STUDIOSB6L está reservada a subscritores ativos PRO, Intermédio e PRO Business. Esta ficha ainda não tem ligação oficial verificada.</p><a class="cta" rel="nofollow" href="${enc(row.cta)}">Área de candidatura para subscritores</a></div>`}
<p data-opportunity-closed hidden><strong>Esta oportunidade já encerrou.</strong> <a href="${base}">Vê as ofertas ativas.</a></p>
<p class="fine">Anúncio de terceiros selecionado pela STUDIOSB6L. Confirma as condições junto da entidade responsável.</p>
</article>`});
}
export function renderDirectory(index){
 return layout({title:'Oportunidades de trabalho e audições',description:'Consulta vagas, audições e oportunidades de música por cargo e cidade, com uma página pública para cada oferta.',path:base,body:`<h1 data-offer-title>Oportunidades de trabalho e audições</h1><p data-offer-guidance>Consulta a localização e as datas. Quando a fonte direta estiver verificada, podes candidatar-te junto da entidade responsável sem pagar à STUDIOSB6L. Algumas fichas têm uma área adicional para subscritores.</p><p class="fine" data-offer-source-language hidden>Os títulos dos anúncios são apresentados em português.</p><ul lang="pt" dir="ltr">${index}</ul><p><a href="/oportunidades/musica/pt/" data-offer-category>Ver a lista por categoria</a></p>`});
}
export async function generate(root='.',now=Date.now()){
 const read=p=>readFileSync(join(root,p),'utf8');
 const write=(p,s)=>writeFileSync(join(root,p),s,'utf8');
 const sources=json(root,'data/music-opportunity-sources.json');
 const publicFeed=json(root,'data/music-opportunities.json');
 const live=publicFeed.enabled?publicFeed.items.filter(x=>Date.parse(x.expiresAt)>now):[];
 validatePublicFeed({enabled:live.length>0,items:live},sources,now);
 const sourcePage=async pt=>(await vocalistOpportunities(new Request(ACCOUNT_ORIGIN+VOCALIST_OPPORTUNITIES+(pt?'?lang=pt':'')),{},now)).text();
 const ptPage=await sourcePage(true), enPage=await sourcePage(false);
 const sourceKey=x=>JSON.stringify([x.section,x.title,x.expires]);
 const curatedIds=new Map(publicOpportunityIds().map(x=>[sourceKey(x),x.id]));
 const curated=parseCards(ptPage).map(x=>{const id=curatedIds.get(sourceKey(x));if(!/^[a-z0-9-]+$/.test(id??''))throw Error('Missing stable curated opportunity ID');return {...x,id};}), english=parseCards(enPage);
 if(curated.length!==english.length||curated.some((x,i)=>x.section!==english[i].section||x.expires!==english[i].expires))throw Error('Curated language versions differ');
 const rows=[...curated.map(x=>({...x,date:datePT(x.date),slug:curatedSlug(x),dated:true,source:'Anúncio externo revisto pela STUDIOSB6L',cta:ACCOUNT_ORIGIN+VOCALIST_APPLICATIONS+'?lang=pt#'+x.section})),...live.map(x=>({slug:feedSlug(x),title:words(x.title),place:words(location(x.city,x.country,x.countryCode)),category:words(x.role||'Oportunidade profissional'),detail:words(x.description),source:words(x.source),date:words(x.deadlineDate||new Date(x.expiresAt).toISOString().slice(0,10)),dated:!!x.deadlineDate,expires:new Date(x.expiresAt).toISOString(),cta:ACCOUNT_ORIGIN+LEGACY_APPLICATION+'?lang=pt&id='+encodeURIComponent(x.id)}))];
 const ids=new Set(rows.map(x=>x.slug));
 if(ids.size!==rows.length)throw Error('Duplicate opportunity permalink');
 const directory='oportunidades/ofertas';mkdirSync(join(root,directory),{recursive:true});
 for(const row of rows){const dst=directory+'/'+row.slug;mkdirSync(join(root,dst),{recursive:true});write(dst+'/index.html',renderOffer(row));}
 // Preserve links already shared, but never display the CTA for a retired offer.
 for(const ent of readdirSync(join(root,directory),{withFileTypes:true})){
  if(!ent.isDirectory()||ids.has(ent.name)||!/^[a-z0-9-]+$/.test(ent.name))continue;
  write(directory+'/'+ent.name+'/index.html',layout({title:'Oportunidade encerrada',description:'Esta oportunidade terminou. Consulta os anúncios ativos.',path:base+ent.name+'/',archive:true,body:`<h1>Oportunidade encerrada</h1><p>Esta oferta já não está ativa. <a href="${base}">Consulta as oportunidades atuais</a>.</p>`}));
 }
 const sorted=[...rows].sort((a,b)=>a.place.localeCompare(b.place,'pt')||a.title.localeCompare(b.title,'pt'));
 const index=sorted.map(row=>`<li data-opportunity-expiry="${enc(row.expires)}" data-opportunity-index><a href="${pathFor(row)}">${enc(row.title)}</a> <span>${enc(row.place)}</span></li>`).join('\n');
 write(directory+'/index.html',renderDirectory(index));
 for(const [pt,page] of [[true,ptPage],[false,enPage]]){
  const p='oportunidades/musica/'+(pt?'pt/':'')+'index.html';
  const head=read(p), begin=page.indexOf('<section');
  if(begin<0)continue;
  let i=0;
  const sections=page.slice(begin,page.indexOf('</main>')).replace(articleRE,article=>article.replace('</article>',`<p><a data-opportunity-detail href="${base}${curatedSlug(curated[i++])}/">${pt?'Ver anúncio':'View opportunity'}</a></p></article>`));
  if(i!==curated.length)throw Error('Missing curated cards');
  const changed=head.replace(/<section[\s\S]+<\/main>/,()=>sections+'</main>');
  if(!changed.includes('data-opportunity-detail'))throw Error('Curated directory template changed');
  write(p,changed);
 }
 const sitemap=read('sitemap.xml');
 const cleaned=sitemap.replace(/\s*<!-- BEGIN OPPORTUNITY URLS -->[\s\S]*?<!-- END OPPORTUNITY URLS -->\s*/,'\n');
 const sitemapUrls=[base,...rows.map(pathFor).sort()].map(x=>`<url><loc>${WEBSITE_ORIGIN+x}</loc></url>`).join('\n');
 if(!cleaned.includes('</urlset>'))throw Error('Invalid sitemap');
 write('sitemap.xml',cleaned.replace('</urlset>',`<!-- BEGIN OPPORTUNITY URLS -->\n${sitemapUrls}\n<!-- END OPPORTUNITY URLS -->\n</urlset>`));
 return {curated:curated.length,feed:live.length,rows};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {curated,feed,rows}=await generate();
 console.log(JSON.stringify({curated,feed,total:rows.length,gothenburg:rows.filter(x=>x.place.includes('Gotemburgo')).map(x=>pathFor(x))}));
}
