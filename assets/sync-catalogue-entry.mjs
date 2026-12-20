import { fetchPublicCatalog } from './sync-model.mjs';

const section=document.querySelector('#catalog-title');
const copy={pt:'Biblioteca de sincronização',en:'Sync library',es:'Biblioteca de sincronización'};
if(section) {
  // The navigation remains absent until a reviewed public preview exists.
  try {
    const tracks=await fetchPublicCatalog();
    if(tracks.length) {
      const row=document.createElement('p');
      row.className='catalog-actions';
      const link=document.createElement('a');
      link.className='btn btn-outline';
      link.id='sync-library-entry';
      const refresh=()=>{
        const appLocale=document.documentElement.lang.split('-')[0];
        const lang=Object.hasOwn(copy,appLocale)?appLocale:'en';
        link.lang=lang;
        link.href='/sync/?lang='+lang;
        link.textContent=copy[lang];
      };
      refresh();
      new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      row.append(link);
      section.insertAdjacentElement('afterend',row);
    }
  } catch { /* Do not expose a navigation entry while the manifests cannot be loaded. */ }
}
