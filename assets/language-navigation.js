(function(){'use strict';const supported=['es','en','fr','de','pt','ja','zh','ar','ru','uk'];const query=new URLSearchParams(location.search);let lang=query.get('lang');const explicitLocale=location.pathname.match(/^\/(es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/)?.[1];if(!supported.includes(lang)&&explicitLocale)lang=explicitLocale;if(!supported.includes(lang)&&location.pathname==='/oportunidades/pt/')lang='pt';if(!supported.includes(lang)){try{lang=localStorage.getItem('b6l-language-manual')}catch(e){}}if(!supported.includes(lang)){lang=['/concertos/','/instrumentos/'].includes(location.pathname)?'pt':'en';}try{localStorage.setItem('b6l-language',lang)}catch(e){}const localizedHome=l=>['ja','zh','ar','ru','uk'].includes(l)?'/'+l+'.html':'/?lang='+l;const localizedArtists=l=>'/artistas/'+(l==='pt'?'':l+'/');const path=location.pathname;const isOpportunityPage=p=>p==='/oportunidades/'||p==='/oportunidades/pt/';const opportunityPage=l=>l==='pt'?'/oportunidades/pt/':'/oportunidades/';if(isOpportunityPage(path)&&path!==opportunityPage(lang)){const next=new URL(location.href);next.pathname=opportunityPage(lang);location.replace(next.href);return;}const profile=path.startsWith('/concertos/artistas/')&&path!=='/concertos/artistas/';if(profile&&!document.querySelector('script[src="/assets/artist-profile-language.js"]')){const script=document.createElement('script');script.src='/assets/artist-profile-language.js';script.defer=true;document.head.append(script)}if(/^\/artistas\/(?:es|en|fr|de|ja|zh|ar|ru|uk)?\/?$/.test(path)&&path!==localizedArtists(lang)){const next=new URL(location.href);next.pathname=localizedArtists(lang);location.replace(next.href);return;}if(/^\/(?:es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/.test(path)&&path!=='/'+lang+'.html'&&['ja','zh','ar','ru','uk'].includes(lang)){const next=new URL('/',location.origin);next.pathname='/'+lang+'.html';next.hash=location.hash;location.replace(next.href);return;}const navWords={pt:['Início','Artistas','Bandas','Concertos','Instrumentos','Parceiros','Empresas','Promotores','Distribuidores','Loja musical','Voltar à página inicial'],en:['Home','Artists','Bands','Concerts','Instruments','Partners','Companies','Promoters','Distributors','Music store','Back to home'],es:['Inicio','Artistas','Bandas','Conciertos','Instrumentos','Socios','Empresas','Promotores','Distribuidores','Tienda musical','Volver al inicio'],fr:['Accueil','Artistes','Groupes','Concerts','Instruments','Partenaires','Entreprises','Organisateurs','Distributeurs','Boutique musicale','Retour à l’accueil'],de:['Startseite','Künstler','Bands','Konzerte','Instrumente','Partner','Unternehmen','Veranstalter','Vertriebe','Musikshop','Zur Startseite'],ru:['Главная','Артисты','Группы','Концерты','Инструменты','Партнёры','Компании','Организаторы','Дистрибьюторы','Музыкальный магазин','На главную'],uk:['Головна','Артисти','Гурти','Концерти','Інструменти','Партнери','Компанії','Організатори','Дистриб’ютори','Музичний магазин','На головну'],zh:['首页','艺人','乐队','音乐会','乐器','合作伙伴','企业','主办方','发行商','音乐商店','返回首页'],ja:['ホーム','アーティスト','バンド','コンサート','楽器','パートナー','企業','主催者','配信会社','音楽ストア','ホームに戻る'],ar:['الرئيسية','الفنانون','الفرق','الحفلات','الآلات','الشركاء','الشركات','المنظمون','الموزعون','متجر الموسيقى','العودة للرئيسية']};const navSource=['Início','Artistas','Bandas','Concertos','Instrumentos','Parceiros','Empresas','Promotores','Distribuidores','Loja musical','Voltar à página inicial'];document.addEventListener('DOMContentLoaded',()=>{if(!document.querySelector('#language,#lang,#b6l-language,#b6l-directory-lang')&&!document.querySelector('.lang-picker')&&!document.querySelector('[data-b6l-language]')){const host=document.querySelector('header .wrap,header .nav,header')||document.body;if(host){const sel=document.createElement('select');sel.id='b6l-directory-lang';sel.setAttribute('aria-label','Select language / Selecionar idioma');sel.style.cssText='background:#142238;color:#f5efe4;border:1px solid #d8bd85;border-radius:6px;padding:8px;font:inherit';const names={pt:'Português',en:'English',es:'Español',fr:'Français',de:'Deutsch',ja:'日本語',zh:'中文',ar:'العربية',ru:'Русский',uk:'Українська'};supported.forEach(l=>{const o=document.createElement('option');o.value=l;o.textContent=names[l];sel.append(o)});sel.value=lang;if(host===document.body){const wrap=document.createElement('div');wrap.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483000;background:#091321;border:1px solid #d8bd85;border-radius:10px;padding:6px;box-shadow:0 3px 18px #0008';wrap.append(sel);host.append(wrap)}else host.append(sel)}}if(lang!=='pt'&&!document.querySelector('script[src="/assets/partners-i18n.js"]')){const words=navWords[lang]||navWords.en;document.querySelectorAll('header a,nav a,footer a').forEach(a=>{if(a.children.length||a.querySelector('img,svg'))return;const raw=a.textContent.trim();const i=navSource.indexOf(raw);if(i>=0)a.textContent=words[i]})}const selector=document.querySelector('#language,#lang,#b6l-language,#b6l-directory-lang');if(selector&&selector.value!==lang&&Array.from(selector.options||[]).some(option=>option.value===lang)){selector.value=lang;selector.dispatchEvent(new Event('change',{bubbles:false}))}document.querySelectorAll('a[href]').forEach(a=>{if(a.target==='_blank'||a.hasAttribute('download'))return;let u;try{u=new URL(a.href)}catch(e){return}if(u.origin!==location.origin||!/^https?:$/.test(u.protocol))return;const destinationLocale=u.pathname.match(/^\/(es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/)?.[1];if(destinationLocale){u.searchParams.set('lang',destinationLocale);a.href=u.href;return;}if(u.pathname.startsWith('/concertos/artistas/')&&u.pathname!=='/concertos/artistas/')u.searchParams.set('lang',lang);else if(!u.searchParams.has('lang')&&!u.hash.startsWith('#mailto'))u.searchParams.set('lang',lang);a.href=u.href})});document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.hasAttribute('download')||a.target==='_blank')return;let u;try{u=new URL(a.href)}catch(_){return}if(u.origin!==location.origin||!/^https?:$/.test(u.protocol))return;const destinationLocale=u.pathname.match(/^\/(es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/)?.[1];if(destinationLocale){u.searchParams.set('lang',destinationLocale);a.href=u.href;return;}if(u.pathname==='/artistas/'||/^\/artistas\/(?:es|en|fr|de|ja|zh|ar|ru|uk)\/?$/.test(u.pathname)){u.pathname=localizedArtists(lang);}else if(u.pathname==='/'||/^\/(?:es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/.test(u.pathname)){const home=new URL(localizedHome(lang),location.origin);u.pathname=home.pathname;u.search=home.search;}else{u.searchParams.set('lang',lang)}a.href=u.href;},true);document.addEventListener('change',e=>{const el=e.target;if(!el||!['language','lang','b6l-language','b6l-directory-lang'].includes(el.id)||!supported.includes(el.value))return;lang=el.value;try{if(e.isTrusted)localStorage.setItem('b6l-language-manual',lang);localStorage.setItem('b6l-language',lang);localStorage.setItem('b6l-lang',lang)}catch(_){}if(el.id==='b6l-directory-lang'){const p=location.pathname;if(/^\/artistas\/(?:es|en|fr|de|ja|zh|ar|ru|uk)?\/?$/.test(p)){const next=new URL('/',location.origin);next.pathname=localizedArtists(lang);location.assign(next.href);return;}if(p==='/'||/^\/(?:es|en|fr|de|pt|ja|zh|ar|ru|uk)\.html$/.test(p)){const next=new URL('/',location.origin);if(['ja','zh','ar','ru','uk'].includes(lang))next.pathname='/'+lang+'.html';else next.searchParams.set('lang',lang);location.assign(next.href);return;}const next=new URL(location.href);if(isOpportunityPage(p))next.pathname=opportunityPage(lang);next.searchParams.set('lang',lang);location.assign(next.href);}},true);})();;(()=>{if(!document.querySelector('link[href="/assets/mobile-polish.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/assets/mobile-polish.css';document.head.appendChild(l)}})();
// A browser-local shortcut only. The administration server still requires sign-in.
(() => {
  const catalogue = location.pathname === '/catalogue.html';
  if (!catalogue && !/^\/(?:index\.html|(?:en|es|fr|de|pt|ja|zh|ar|ru|uk)\.html)?$/.test(location.pathname)) return;
  const key = 'b6l-admin-shortcut-visible-v1';
  const flag = '#ativar-atalho-privado';
  const labels = {
    en: 'Administrator access', pt: 'Acesso de administrador', es: 'Acceso de administración',
    fr: 'Accès administrateur', de: 'Administratorzugang', ja: '管理者アクセス',
    zh: '管理员入口', ar: 'دخول المسؤول', ru: 'Вход администратора', uk: 'Вхід адміністратора'
  };
  function render() {
    const current = document.getElementById('b6l-private-footer');
    const activate = location.hash === flag;
    let visible;
    try {
      if (activate) localStorage.setItem(key, '1');
      visible = localStorage.getItem(key) === '1';
    } catch { return; }
    if (!visible) {
      if (current) current.hidden = true;
      return;
    }
    const header = document.querySelector('body > header') || document.querySelector('header');
    if (!header) return;
    const slot = current || document.createElement('div');
    slot.id = 'b6l-private-footer';
    slot.style.cssText = 'max-width:1100px;margin:12px auto;padding:0 16px;text-align:start';
    let link = document.getElementById('b6l-private-open');
    if (!link) {
      link = document.createElement('a');
      link.id = 'b6l-private-open';
      slot.append(link);
    }
    link.href = 'https://studiosb6l-artists-api.studiosb6l.workers.dev/administracao/';
    link.referrerPolicy = 'no-referrer';
    const locale = document.querySelector('#language,#lang,#b6l-language,#b6l-directory-lang')?.value
      || document.documentElement.lang.split('-')[0];
    const label = labels[locale] || labels.en;
    link.textContent = '🔒 ' + label;
    link.setAttribute('aria-label', label);
    link.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;background:#0d2036;color:#f5dc9d;border:1px solid #c9a65c;border-radius:8px;padding:0 14px;font:600 14px Arial,sans-serif;text-decoration:none';
    if (header.nextElementSibling !== slot) header.after(slot);
    slot.hidden = false;
    if (activate) {
      history.replaceState(null, '', location.pathname + location.search);
      slot.scrollIntoView({block:'center'});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
  window.addEventListener('pageshow', render);
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', event => { if (!event.key || event.key === key) render(); });
  document.addEventListener('change', event => {
    if (['language','lang','b6l-language','b6l-directory-lang'].includes(event.target.id)) render();
  });
})();

// Give sign-in and registration distinct, direct targets on all homepage variants.
(() => {
  if (!/^\/(?:index\.html|(?:en|es|fr|de|pt|ja|zh|ar|ru|uk)\.html)?$/.test(location.pathname)) return;
  const labels = {
    en:['Sign in to my account','Create an account'], pt:['Entrar na minha conta','Criar conta'],
    es:['Entrar en mi cuenta','Crear cuenta'], fr:['Accéder à mon compte','Créer un compte'],
    de:['Bei meinem Konto anmelden','Konto erstellen'], ja:['マイアカウントにログイン','アカウントを作成'],
    zh:['登录我的账户','创建账户'], ar:['الدخول إلى حسابي','إنشاء حساب'],
    ru:['Войти в мой аккаунт','Создать аккаунт'], uk:['Увійти до мого облікового запису','Створити обліковий запис']
  };
  const shared = 'https://studiosb6l-artists-api.studiosb6l.workers.dev/conta/';
  function setup() {
    const nav = document.querySelector('header .header-shortcuts');
    if (!nav || !document.documentElement) return;
    const picker = document.querySelector('#language,#lang,#b6l-language,#b6l-directory-lang');
    const render = () => {
      const current = picker?.value || document.documentElement.lang.split('-')[0];
      const lang = Object.hasOwn(labels,current) ? current : 'en';
      let sign = nav.querySelector('#b6l-my-account-entry');
      let register = nav.querySelector('#b6l-create-account-entry');
      if (!sign || !register) {
        sign=document.createElement('a'); sign.id='b6l-my-account-entry';
        register=document.createElement('a'); register.id='b6l-create-account-entry';
        nav.querySelector('[data-shortcut="account"]')?.remove();
        nav.prepend(sign,register);
      }
      sign.href=shared+'?lang='+encodeURIComponent(lang);
      register.href='/conta/?tipo=visitor&lang='+encodeURIComponent(lang)+'#registration-panel';
      sign.textContent=labels[lang][0];
      register.textContent=labels[lang][1];
    };
    render();
    picker?.addEventListener('change',render);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();

// Share the language picker with public pages without changing their locale routing.
(() => {
  const selector='script#b6l-unified-language-loader';
  if(typeof document.head?.append !== 'function')return;
  if(document.querySelector(selector))return;
  const script=document.createElement('script');
  script.src='/assets/unified-language-picker.js?v=2';
  script.id='b6l-unified-language-loader';
  script.setAttribute('data-b6l-unified-language-loader','');
  document.head.append(script);
})();
