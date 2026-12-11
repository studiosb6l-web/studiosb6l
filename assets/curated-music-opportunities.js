for(const item of document.querySelectorAll('article[data-expires]')){
 const expires=Date.parse(item.dataset.expires);
 if(!Number.isFinite(expires)||expires<=Date.now())item.remove();
}
for(const section of document.querySelectorAll('section[id]'))if(!section.querySelector('article'))section.hidden=true;
