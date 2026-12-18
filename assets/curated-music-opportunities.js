for(const item of document.querySelectorAll('article[data-expires]')){
 const expires=Date.parse(item.dataset.expires);
 if(!Number.isFinite(expires)||expires<=Date.now())item.remove();
}
for(const section of document.querySelectorAll('section[id]'))if(!section.querySelector('article'))section.hidden=true;
const now=Date.now();
const urgent=[...document.querySelectorAll('article[data-deadline]')]
 .map(item=>[item,Number(item.dataset.deadline)])
 .filter(([,at])=>at>now&&at-now<15*86400000)
 .sort((a,b)=>a[1]-b[1]).slice(0,3);
for(const badge of document.querySelectorAll('article .urgent-badge'))badge.remove();
for(const [item] of urgent){
 const badge=document.createElement('p');
 badge.className='urgent-badge';
 badge.lang=document.documentElement.lang;
 badge.dir='auto';
 badge.textContent=window.b6lCuratedUrgent || (document.documentElement.lang==='pt'?'URGENTE':'URGENT');
 item.querySelector('.location')?.after(badge);
}
