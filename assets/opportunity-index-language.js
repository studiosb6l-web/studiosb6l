/* Translate the directory interface, not the editorial titles or application destinations. */
(() => {
  'use strict';
  const labels = {
    pt:['Navegação','Todas as oportunidades','Oportunidades de trabalho e audições',"Consulta a localização e as datas. Quando a fonte direta estiver verificada, podes candidatar-te junto da entidade responsável sem pagar à STUDIOSB6L. Algumas fichas têm uma área adicional para subscritores.",'Ver a lista por categoria','Os títulos dos anúncios são apresentados em português.','Escolher idioma'],
    en:['Navigation','All opportunities','Jobs and auditions',"Check the location and dates. Where a direct source has been verified, apply with the organiser without paying STUDIOSB6L. Some listings also have a subscriber area.",'Browse by category','Listing titles are shown in Portuguese.','Choose language'],
    es:['Navegación','Todas las oportunidades','Ofertas de empleo y audiciones',"Consulta la ubicación y las fechas. Si se ha verificado la fuente directa, presenta tu solicitud a la entidad responsable sin pagar a STUDIOSB6L. Algunas fichas también tienen un área para suscriptores.",'Ver la lista por categoría','Los títulos de los anuncios se muestran en portugués.','Elegir idioma'],
    fr:['Navigation','Toutes les opportunités','Offres d’emploi et auditions',"Vérifiez le lieu et les dates. Lorsque la source directe a été vérifiée, postulez auprès de l’organisateur sans payer STUDIOSB6L. Certaines annonces disposent aussi d’un espace abonnés.",'Consulter le répertoire par catégorie','Les titres des annonces sont affichés en portugais.','Choisir la langue'],
    de:['Navigation','Alle Chancen','Stellenangebote und Vorsprechen',"Prüfen Sie Ort und Termine. Bei bestätigter Originalquelle bewerben Sie sich direkt beim Veranstalter, ohne an STUDIOSB6L zu zahlen. Manche Einträge haben zusätzlich einen Abonnentenbereich.",'Anzeigen nach Kategorie ansehen','Die Anzeigentitel werden auf Portugiesisch angezeigt.','Sprache wählen'],
    ja:['ナビゲーション','すべての募集','求人とオーディション',"場所と日程をご確認ください。公式情報を確認済みの場合は、STUDIOSB6Lへの支払いなしで主催者に直接応募できます。一部の募集には購読者向けエリアもあります。",'カテゴリー別に見る','募集のタイトルはポルトガル語で表示されます。','言語を選択'],
    zh:['导航','所有机会','招聘与试演',"请查看地点与日期。直接来源经核实后，可向主办方申请，无需向 STUDIOSB6L 付费。部分信息另设订阅用户区域。",'按类别查看','招募信息的标题以葡萄牙语显示。','选择语言'],
    ar:['التنقل','جميع الفرص','الوظائف وتجارب الأداء',"تحقق من الموقع والتواريخ. عند التحقق من المصدر المباشر، يمكنك التقدّم لدى الجهة المسؤولة دون دفع أي مبلغ إلى STUDIOSB6L. لبعض الإعلانات مساحة إضافية للمشتركين.",'تصفّح حسب الفئة','تظهر عناوين الإعلانات باللغة البرتغالية.','اختر اللغة'],
    ru:['Навигация','Все возможности','Вакансии и прослушивания',"Проверьте место и даты. Если первоисточник проверен, подайте заявку напрямую организатору без оплаты STUDIOSB6L. У некоторых объявлений также есть раздел для подписчиков.",'Посмотреть список по категориям','Заголовки объявлений отображаются на португальском языке.','Выбрать язык'],
    uk:['Навігація','Усі можливості','Вакансії та прослуховування',"Перевірте місце та дати. Якщо першоджерело перевірено, подавайте заявку безпосередньо організатору без оплати STUDIOSB6L. Деякі оголошення також мають розділ для передплатників.",'Переглянути список за категоріями','Заголовки оголошень відображаються португальською мовою.','Обрати мову']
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
