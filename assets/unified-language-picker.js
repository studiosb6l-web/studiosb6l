/* One presentation; each page keeps its own language options and destinations. */
(() => {
  'use strict';
  const languages={
    en:'🇬🇧 English',pt:'🇵🇹 Português',es:'🇪🇸 Español',fr:'🇫🇷 Français',de:'🇩🇪 Deutsch',
    ja:'🇯🇵 日本語',zh:'🇨🇳 简体中文',ar:'🇸🇦 العربية',ru:'🇷🇺 Русский',uk:'🇺🇦 Українська'
  };
  const labels={en:'Choose language',pt:'Escolher idioma',es:'Elegir idioma',fr:'Choisir la langue',
    de:'Sprache wählen',ja:'言語を選択',zh:'选择语言',ar:'اختر اللغة',ru:'Выбрать язык',uk:'Обрати мову'};
  const key=value=>String(value||'').toLowerCase().split(/[-_]/)[0];
  const known=value=>Object.hasOwn(languages,key(value));
  const selectQuery='select:is(#language,#lang,#b6l-language,#b6l-directory-lang,#landingLanguage,#account-language,.lang-picker,[data-b6l-language])';
  function decorate(menu){
    const choices=Array.from(menu.options).filter(opt=>known(opt.value));
    if(choices.length<2)return;
    for(const opt of choices){
      const label=languages[key(opt.value)];
      if(opt.textContent!==label)opt.textContent=label;
      opt.lang=key(opt.value);
    }
    menu.classList.add('b6l-unified-language-picker');
    menu.setAttribute('aria-label',labels[key(document.documentElement.lang)]||labels.en);
  }
  function collapsePageLinks(nav){
    if(nav.querySelector('select'))return;
    const links=Array.from(nav.querySelectorAll('a[hreflang][href]')).filter(a=>known(a.hreflang));
    if(links.length<2 || links.length!==nav.querySelectorAll('a').length)return;
    const destinations=new Map();
    const menu=document.createElement('select');
    for(const a of links){
      const url=new URL(a.href,location.href);
      if(url.origin!==location.origin || !/^https?:$/.test(url.protocol))return;
      const lang=key(a.hreflang);
      if(destinations.has(lang))return;
      destinations.set(lang,a);
      const option=document.createElement('option');
      option.value=lang;
      option.textContent=languages[lang];
      menu.append(option);
    }
    const current=key(links.find(a=>a.getAttribute('aria-current')==='page')?.hreflang||document.documentElement.lang);
    if(destinations.has(current))menu.value=current;
    menu.addEventListener('change',()=>{
      const anchor=destinations.get(menu.value);
      if(!anchor)return;
      // Some pages update the target anchor as visitors move between sections.
      // Resolve it when the choice is made, not when this menu is created.
      const next=new URL(anchor.href,location.href);
      if(next.origin!==location.origin || !/^https?:$/.test(next.protocol))return;
      try{localStorage.setItem('b6l-language-manual',menu.value)}catch{}
      location.assign(next.href);
    });
    decorate(menu);
    nav.classList.add('b6l-unified-language-nav');
    nav.append(menu);
    for(const link of links)link.hidden=true;
  }
  function studioSwitch(){
    if(!['/label/','/raio-x/estudio/'].includes(location.pathname))return;
    if(document.querySelector(selectQuery)||document.getElementById('b6l-public-studio-language'))return;
    const nav=document.querySelector('main nav,header nav,nav');
    if(!nav)return;
    const menu=document.createElement('select');
    menu.id='b6l-public-studio-language';
    for(const value of ['en','pt']){
      const option=document.createElement('option');
      option.value=value;option.textContent=languages[value];menu.append(option);
    }
    menu.value=key(document.documentElement.lang)==='pt'?'pt':'en';
    menu.addEventListener('change',()=>{
      const next=new URL(location.href);
      next.searchParams.set('lang',menu.value);
      try{localStorage.setItem('b6l-language-manual',menu.value)}catch{}
      location.assign(next.href);
    });
    decorate(menu);
    nav.append(menu);
  }
  function run(){
    studioSwitch();
    document.querySelectorAll(selectQuery).forEach(decorate);
    document.querySelectorAll('nav.language-nav,nav[aria-label="Languages"]').forEach(collapsePageLinks);
  }
  if(!document.querySelector('link[data-b6l-unified-language-css]')){
    const css=document.createElement('link');
    css.rel='stylesheet';
    css.href='/assets/unified-language-picker.css?v=1';
    css.setAttribute('data-b6l-unified-language-css','');
    document.head.append(css);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});
  else run();
  new MutationObserver(run).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
