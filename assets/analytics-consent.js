/* STUDIOSB6L: optional analytics, loaded only after consent */
(function(){
const key='studiosb6l_analytics_consent',id='G-5R9B2QN6V1';
if(window.b6lAnalyticsConsentInitialized)return;
window.b6lAnalyticsConsentInitialized=true;
const origin='https://www.studiosb6l.com';
const path=location.pathname;
const originalAnalyticsPages=new Set(['/', '/catalogue.html', '/obras/salve-regina/', '/obras/vivaldi/',
 '/en/works/salve-regina/', '/en/works/vivaldi/', '/instrumentos/', '/concertos/', '/concertos/barcelona/', '/concertos/lisboa/']);
// Exact public routes only. Account, member tools and application details stay outside analytics.
const additionalPublicPages=new Set([
 '/es.html', '/en.html', '/fr.html', '/de.html', '/ja.html', '/zh.html', '/ar.html', '/uk.html', '/ru.html',
 '/licenciamento/', '/oportunidades/', '/oportunidades/pt/', '/concertos/artistas/',
 '/obras/the-wonderful-world-of-oz/', '/en/works/the-wonderful-world-of-oz/', '/obras/moyo-wa-afrika/'
]);
// Match the directory's locale redirect so a visitor is counted only at the destination.
function isOpportunityDestination(){
  if(path!=='/oportunidades/'&&path!=='/oportunidades/pt/')return true;
  const supported=['es','en','fr','de','pt','ja','zh','ar','ru','uk'];
  let locale=new URLSearchParams(location.search||'').get('lang');
  if(!supported.includes(locale)&&path==='/oportunidades/pt/')locale='pt';
  if(!supported.includes(locale)){
    try{locale=localStorage.getItem('b6l-language-manual');}catch{}
  }
  return (locale==='pt')===(path==='/oportunidades/pt/');
}
const approvedPage=location.origin===origin&&(originalAnalyticsPages.has(path)||additionalPublicPages.has(path))&&isOpportunityDestination();
const disableKey='ga-disable-'+id;
function disable(){window[disableKey]=true;}
if(choice()!=='yes')disable();
window.addEventListener?.('storage',event=>{if((event.key===key||event.key===null)&&choice()!=='yes')disable();});

const strings={
pt:['Privacidade e estatísticas','Utilizamos cookies opcionais do Google Analytics para compreender as visitas ao nosso site. Pode aceitar ou recusar e alterar a sua escolha a qualquer momento.','Informações de privacidade da Google','Recusar','Aceitar','Preferências de privacidade'],
es:['Privacidad y estadísticas','Utilizamos cookies opcionales de Google Analytics para comprender las visitas a nuestro sitio. Puede aceptar o rechazar y cambiar su elección en cualquier momento.','Información de privacidad de Google','Rechazar','Aceptar','Preferencias de privacidad'],
en:['Privacy & analytics','We use optional Google Analytics cookies to understand visits to our website. You can accept or reject and change your choice at any time.','Google privacy information','Reject','Accept','Privacy preferences'],
fr:['Confidentialité et statistiques','Nous utilisons des cookies Google Analytics facultatifs pour comprendre les visites sur notre site. Vous pouvez accepter ou refuser et modifier votre choix à tout moment.','Confidentialité chez Google','Refuser','Accepter','Préférences de confidentialité'],
de:['Datenschutz und Statistiken','Wir verwenden optionale Google-Analytics-Cookies, um Besuche auf unserer Website zu verstehen. Sie können zustimmen oder ablehnen und Ihre Auswahl jederzeit ändern.','Datenschutz bei Google','Ablehnen','Akzeptieren','Datenschutzeinstellungen'],
ja:['プライバシーと統計','サイトの利用状況を把握するため、任意の Google Analytics Cookie を使用します。許可も拒否もでき、選択はいつでも変更できます。','Google のプライバシー情報','拒否','許可','プライバシー設定'],
zh:['隐私与统计','我们使用可选的 Google Analytics Cookie 来了解网站访问情况。您可以接受或拒绝，并随时更改选择。','Google 隐私信息','拒绝','接受','隐私设置'],
ar:['الخصوصية والإحصاءات','نستخدم ملفات تعريف ارتباط اختيارية من Google Analytics لفهم زيارات موقعنا. يمكنك القبول أو الرفض وتغيير خيارك في أي وقت.','معلومات الخصوصية لدى Google','رفض','قبول','تفضيلات الخصوصية'],
uk:['Конфіденційність і статистика','Ми використовуємо необов’язкові файли cookie Google Analytics, щоб розуміти, як відвідують наш сайт. Ви можете прийняти або відхилити їх і будь-коли змінити свій вибір.','Інформація про конфіденційність Google','Відхилити','Прийняти','Налаштування конфіденційності'],
ru:['Конфиденциальность и статистика','Мы используем необязательные файлы cookie Google Analytics, чтобы понимать, как посещают наш сайт. Вы можете принять или отклонить их и изменить свой выбор в любое время.','Информация Google о конфиденциальности','Отклонить','Принять','Настройки конфиденциальности']
};
function lang(){var v=(document.documentElement.lang||'en').toLowerCase().split('-')[0];return Object.hasOwn(strings,v)?v:'en'}
function load(){
  if(!approvedPage||choice()!=='yes')return;
  window[disableKey]=false;
  if(window.b6lAnalyticsLoaded)return;
  window.b6lAnalyticsLoaded=true;
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){window.dataLayer.push(arguments)};
  window.gtag('consent','default',{ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('js',new Date());
  window.gtag('config',id,{page_location:origin+path,page_referrer:'',send_page_view:true});
  var s=document.createElement('script');s.async=true;
  s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);
  document.head.appendChild(s);
}
function report(name,fields){
 if(!approvedPage||choice()!=='yes'||window[disableKey]||!window.b6lAnalyticsLoaded||typeof window.gtag!=='function')return;
 window.gtag('event',name,{send_to:id,page_location:origin+path,page_referrer:'',...fields});
}
function choice(){try{return localStorage.getItem(key)}catch(e){return null}}
function panel(){if(document.getElementById('b6l-consent-panel'))return;var t=strings[lang()],p=document.createElement('section');p.id='b6l-consent-panel';p.setAttribute('role','dialog');p.setAttribute('aria-label',t[0]);p.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;max-width:490px;margin:auto;z-index:2147483647;background:linear-gradient(145deg,#182536,#0d1522);color:#f7f4ec;border:1px solid #c3a36b;border-radius:14px;padding:22px;box-sizing:border-box;font:14px/1.6 Arial,sans-serif;box-shadow:0 12px 36px #0009';
var title=document.createElement('strong');title.textContent='STUDIOSB6L · '+t[0];title.style.cssText='display:block;font-size:16px;color:#e6c78b;margin-bottom:9px';p.appendChild(title);
var desc=document.createElement('p');desc.textContent=t[1];desc.style.cssText='margin:0 0 10px';p.appendChild(desc);
var link=document.createElement('a');link.href='https://policies.google.com/privacy';link.target='_blank';link.rel='noopener noreferrer';link.textContent=t[2];link.style.cssText='color:#e6c78b;text-decoration:underline;display:inline-block;margin-bottom:16px';p.appendChild(link);
var buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:12px;flex-wrap:wrap';[['no',t[3]],['yes',t[4]]].forEach(function(pair){var b=document.createElement('button');b.type='button';b.textContent=pair[1];b.style.cssText='flex:1;min-width:110px;padding:11px 20px;border:1px solid #c3a36b;border-radius:7px;cursor:pointer;font-weight:700;background:'+(pair[0]==='yes'?'#c3a36b':'transparent')+';color:'+(pair[0]==='yes'?'#101722':'#f7f4ec');b.addEventListener('click',function(){try{localStorage.setItem(key,pair[0])}catch(e){}p.remove();if(pair[0]==='yes'&&choice()==='yes'){window[disableKey]=false;load();}else{disable();if(window.b6lAnalyticsLoaded)location.reload()}});buttons.appendChild(b)});p.appendChild(buttons);document.body.appendChild(p)}
function init(){if(!approvedPage)return;if(choice()==='yes')load();else if(choice()!=='no')panel();var b=document.createElement('button');b.type='button';b.id='b6l-privacy-settings';b.style.cssText='display:block;margin:16px auto;padding:9px 15px;background:transparent;color:#e6c78b;border:1px solid #b99b62;border-radius:7px;cursor:pointer;font:13px Arial,sans-serif';function translate(){b.textContent=strings[lang()][5];var p=document.getElementById('b6l-consent-panel');if(p){p.remove();panel()}}translate();b.addEventListener('click',panel);document.body.appendChild(b);var selector=document.getElementById('language');if(selector)selector.addEventListener('change',function(){setTimeout(translate,0)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

const approvedPlatforms=new Map([
  ['https://open.spotify.com/artist/4K6J65P6kux1MGx7n5KKtm','spotify'],
  ['https://music.amazon.com/artists/B0GLXT7SHK/banda-6-latinos','amazon_music'],
  ['https://music.apple.com/es/artist/banda-6-latinos/1875143007','apple_music'],
  ['https://music.youtube.com/channel/UCv80-gCR302MrimEjoGNmbQ','youtube_music'],
  ['https://www.deezer.com/artist/371701511','deezer'],
  ['https://tidal.com/artist/banda-6-latinos/74099516','tidal']
]);
const legacyPages=new Set(['/obras/salve-regina/', '/obras/vivaldi/', '/en/works/salve-regina/', '/en/works/vivaldi/']);
const legacyEvents=new Set(['music_store_click','licensing_click','listen_external_click','listen_vivaldi_spotify','listen_vivaldi_amazon','listen_vivaldi_youtube_music']);
const licensingSelector='#sync-rights-action,#industry-email,#rights-contact-action,#detail-email,#selected-works .work-email';
document.addEventListener('click',event=>{
  if(!approvedPage||choice()!=='yes')return;
  const anchor=event.target?.closest?.('a[href]');
  if(!anchor)return;
  let destination;
  try {destination=new URL(anchor.href,origin);} catch {return;}
  if(path==='/' && destination.origin===origin && destination.pathname==='/conta/' &&
      destination.searchParams.get('tipo')==='visitor'){
    report('visitor_signup_click',{entry_point:'homepage'});return;
  }
  if(path==='/catalogue.html' && anchor.closest?.('#where-to-listen') && destination.protocol==='https:'){
    const platform=approvedPlatforms.get(destination.origin+destination.pathname);
    if(platform){report('official_listening_click',{platform});return;}
  }
  if(destination.protocol==='mailto:' && (path==='/'||path==='/catalogue.html') && anchor.matches?.(licensingSelector)){
    report('licensing_enquiry_intent_click');return;
  }
  // Existing artist-release routes retain their event names, never their href.
  const legacy=anchor.dataset?.analyticsEvent;
  if(legacyPages.has(path)&&legacyEvents.has(legacy))report(legacy);
});
})();
