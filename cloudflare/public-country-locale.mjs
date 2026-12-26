// Only a site language is returned; the visitor's location is not logged or returned.
const origin = 'https://www.studiosb6l.com';
const account = 'https://studiosb6l-artists-api.studiosb6l.workers.dev';
const countries = {
  es: 'ES AR BO CL CO CR CU DO EC GQ GT HN MX NI PA PE PR PY SV UY VE',
  pt: 'PT BR AO CV GW MZ ST TL',
  fr: 'FR MC BJ BF CD CG CI GA GN ML NE SN TG',
  de: 'DE AT LI',
  ja: 'JP',
  zh: 'CN HK MO TW',
  ar: 'AE BH DZ EG IQ JO KW LB LY MA OM PS QA SA SD SY TN YE',
  ru: 'RU BY',
  uk: 'UA'
};
const multilingual = {BE:['fr','de','en'],CA:['en','fr'],CH:['de','fr','en'],LU:['fr','de','en']};
const byCountry = new Map(Object.entries(countries).flatMap(([lang,list]) => list.split(' ').map(code => [code,lang])));
export function localeForCountry(country, acceptLanguage = '') {
  const preferred = multilingual[country];
  if (!preferred) return byCountry.get(country) || 'en';
  const ranked = acceptLanguage.slice(0,512).split(',').map((token,index) => {
    const [tag, part] = token.trim().toLowerCase().split(';');
    const q = part ? Number(part.trim().replace(/^q=/,'')) : 1;
    return {lang:tag.split('-')[0],index,q:q > 0 && q <= 1 ? q : 0};
  }).filter(item => item.q > 0 && preferred.includes(item.lang)).sort((a,b) => b.q-a.q || a.index-b.index);
  return ranked[0]?.lang || 'en';
}
export function publicLocaleResponse(request) {
  const from = request.headers.get('Origin');
  const headers = {
    'Cache-Control':'private, no-store',
    'Content-Type':'application/json; charset=utf-8',
    'X-Content-Type-Options':'nosniff',
    'Vary':'Origin'
  };
  if (from && from !== origin && from !== account) return new Response(null,{status:403,headers});
  if (from) headers['Access-Control-Allow-Origin'] = from;
  if (request.method !== 'GET') return new Response(null,{status:405,headers:{...headers,'Allow':'GET'}});
  return new Response(JSON.stringify({language:localeForCountry(request.cf?.country,request.headers.get('Accept-Language') || '')}),{headers});
}
