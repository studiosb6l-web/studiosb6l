/* Translate the directory interface, not the editorial titles or application destinations. */
(() => {
  'use strict';
  const labels = {
    pt:['Navegação','Todas as oportunidades','Oportunidades de trabalho e audições','Consulta o anúncio, a localização e as datas. A candidatura oficial é reservada aos subscritores.','Ver a lista por categoria','Os títulos dos anúncios são apresentados em português.','Escolher idioma'],
    en:['Navigation','All opportunities','Jobs and auditions','Check the listing, location and dates. Only subscribers can access the official application.','Browse by category','Listing titles are shown in Portuguese.','Choose language'],
    es:['Navegación','Todas las oportunidades','Ofertas de empleo y audiciones','Consulta el anuncio, la ubicación y las fechas. La solicitud oficial está reservada a los suscriptores.','Ver la lista por categoría','Los títulos de los anuncios se muestran en portugués.','Elegir idioma'],
    fr:['Navigation','Toutes les opportunités','Offres d’emploi et auditions','Consultez l’annonce, le lieu et les dates. La candidature officielle est réservée aux abonnés.','Consulter le répertoire par catégorie','Les titres des annonces sont affichés en portugais.','Choisir la langue'],
    de:['Navigation','Alle Chancen','Stellenangebote und Vorsprechen','Prüfen Sie Anzeige, Ort und Termine. Die offizielle Bewerbung ist Abonnenten vorbehalten.','Anzeigen nach Kategorie ansehen','Die Anzeigentitel werden auf Portugiesisch angezeigt.','Sprache wählen'],
    ja:['ナビゲーション','すべての募集','求人とオーディション','募集内容、場所、日程をご確認ください。正式な応募は購読者のみ可能です。','カテゴリー別に見る','募集のタイトルはポルトガル語で表示されます。','言語を選択'],
    zh:['导航','所有机会','招聘与试演','请查看招募信息、地点及日期。正式申请仅向订阅用户开放。','按类别查看','招募信息的标题以葡萄牙语显示。','选择语言'],
    ar:['التنقل','جميع الفرص','الوظائف وتجارب الأداء','اطّلع على الإعلان والموقع والتواريخ. التقديم الرسمي متاح للمشتركين فقط.','تصفّح حسب الفئة','تظهر عناوين الإعلانات باللغة البرتغالية.','اختر اللغة'],
    ru:['Навигация','Все возможности','Вакансии и прослушивания','Проверьте объявление, место и даты. Официальная подача заявки доступна только подписчикам.','Посмотреть список по категориям','Заголовки объявлений отображаются на португальском языке.','Выбрать язык'],
    uk:['Навігація','Усі можливості','Вакансії та прослуховування','Перевірте оголошення, місце та дати. Офіційне подання заявки доступне лише передплатникам.','Переглянути список за категоріями','Заголовки оголошень відображаються португальською мовою.','Обрати мову']
  };
  const nav = document.querySelector('[data-offer-directory-nav]');
  const picker = document.getElementById('b6l-directory-lang');
  const home = nav.querySelector('a');
  const all = nav.querySelector('[data-offer-all]');
  const title = document.querySelector('[data-offer-title]');
  const guidance = document.querySelector('[data-offer-guidance]');
  const category = document.querySelector('[data-offer-category]');
  const sourceNotice = document.querySelector('[data-offer-source-language]');
  const root = document.documentElement;
  let remembered;
  try { remembered = localStorage.getItem('b6l-language-manual'); } catch {}
  const explicit = new URLSearchParams(location.search).get('lang');
  picker.value = [explicit,remembered,'pt'].find(key => Object.hasOwn(labels,key));
  function render() {
    const lang = picker.value;
    if (!Object.hasOwn(labels,lang)) return;
    const [navigation, allCopy, heading, instructions, categoryCopy, notice, choose] = labels[lang];
    root.lang = lang==='zh' ? 'zh-Hans' : lang;
    root.dir = lang==='ar' ? 'rtl' : 'ltr';
    nav.setAttribute('aria-label',navigation);
    picker.setAttribute('aria-label',choose);
    for (const [node,copy] of [[all,allCopy],[title,heading],[guidance,instructions],[category,categoryCopy],[sourceNotice,notice]]) node.textContent=copy;
    sourceNotice.hidden = lang==='pt';
    document.title = heading+' | STUDIOSB6L';
    home.href = '/?lang='+lang;
    all.href = '/oportunidades/ofertas/?lang='+lang;
    category.href = lang==='pt' ? '/oportunidades/musica/pt/' : '/oportunidades/musica/?lang='+lang;
  }
  picker.addEventListener('change',()=>{
    if (!Object.hasOwn(labels,picker.value)) return;
    const url = new URL(location.href);
    url.searchParams.set('lang',picker.value);
    history.replaceState(null,'',url);
    try { localStorage.setItem('b6l-language-manual',picker.value); } catch {}
    render();
  });
  render();
})();
