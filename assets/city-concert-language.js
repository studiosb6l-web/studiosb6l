/* One localized interface for the two public city agendas; original event copy/URLs stay with their source. */
(() => {
  'use strict';
  const copy = {
    pt: 'Lisboa|Barcelona|Concertos de música clássica em {city}|Agenda de {city}|Uma seleção de música clássica ao vivo. Os próximos concertos aparecem primeiro e as datas passadas ficam no arquivo.|Três propostas de música clássica ao vivo, do recital de câmara ao repertório coral e sinfónico.|Concertos e bilhetes|Próximos concertos|Confirma os horários locais e a disponibilidade diretamente com o organizador.|Concertos passados|Arquivo de programas. Estas datas já passaram.|Não temos próximos concertos confirmados nesta seleção. Consulta a programação oficial:|Agenda musical do CCB|Agenda da Gulbenkian|Consultar programa e bilhetes|Consultar programa|Seleção editorial STUDIOS B6L. Última atualização:|Concertos em {city}|Ouvir Salve Regina|Agenda internacional de concertos|Newsletter STUDIOS B6L|Os nomes, locais e descrições dos concertos mantêm o idioma de publicação.|Navegação|Escolher idioma',
    en: 'Lisbon|Barcelona|Classical music concerts in {city}|{city} concert guide|A selection of live classical music. Upcoming concerts appear first and past dates are in the archive.|Three live classical music picks, from a chamber recital to choral and symphonic repertoire.|Concerts and tickets|Upcoming concerts|Check local times and availability directly with the organiser.|Past concerts|Programme archive. These dates have passed.|No upcoming concerts are confirmed in this selection. See the official programmes:|CCB music calendar|Gulbenkian calendar|View programme and tickets|View programme|STUDIOS B6L editorial selection. Last updated:|Concerts in {city}|Listen to Salve Regina|International concert guide|STUDIOS B6L newsletter|Concert titles, venues and descriptions remain in their published language.|Navigation|Choose language',
    es: 'Lisboa|Barcelona|Conciertos de música clásica en {city}|Agenda de {city}|Una selección de música clásica en directo. Los próximos conciertos aparecen primero y las fechas pasadas se guardan en el archivo.|Tres propuestas de música clásica en directo, del recital de cámara al repertorio coral y sinfónico.|Conciertos y entradas|Próximos conciertos|Confirma los horarios locales y la disponibilidad directamente con el organizador.|Conciertos pasados|Archivo de programas. Estas fechas ya han pasado.|No hay nuevos conciertos confirmados en esta selección. Consulta la programación oficial:|Agenda musical del CCB|Agenda de la Gulbenkian|Consultar programa y entradas|Consultar programa|Selección editorial de STUDIOS B6L. Última actualización:|Conciertos en {city}|Escuchar Salve Regina|Agenda internacional de conciertos|Boletín de STUDIOS B6L|Los títulos, recintos y descripciones de los conciertos conservan el idioma de publicación.|Navegación|Elegir idioma',
    fr: 'Lisbonne|Barcelone|Concerts de musique classique à {city}|Agenda de {city}|Une sélection de concerts classiques. Les prochains concerts apparaissent en premier ; les dates passées sont archivées.|Trois idées de sorties classiques, du récital de chambre au répertoire choral et symphonique.|Concerts et billets|Prochains concerts|Vérifiez les horaires locaux et les disponibilités directement auprès de l’organisateur.|Concerts passés|Archives des programmes. Ces dates sont passées.|Aucun nouveau concert n’est confirmé dans cette sélection. Consultez les programmes officiels :|Agenda musical du CCB|Agenda de la Gulbenkian|Voir le programme et les billets|Voir le programme|Sélection éditoriale de STUDIOS B6L. Dernière mise à jour :|Concerts à {city}|Écouter Salve Regina|Agenda international des concerts|Lettre d’information STUDIOS B6L|Les titres, salles et descriptions des concerts conservent leur langue de publication.|Navigation|Choisir la langue',
    de: 'Lissabon|Barcelona|Klassikkonzerte in {city}|Konzertkalender für {city}|Eine Auswahl klassischer Live-Musik. Kommende Konzerte stehen an erster Stelle, vergangene Termine im Archiv.|Drei Klassikempfehlungen, vom Kammerkonzert bis zu Chor- und Sinfoniewerken.|Konzerte und Tickets|Kommende Konzerte|Prüfe Ortszeiten und Verfügbarkeit direkt beim Veranstalter.|Vergangene Konzerte|Programmarchiv. Diese Termine sind bereits vergangen.|In dieser Auswahl sind keine weiteren Konzerte bestätigt. Schau in die offiziellen Programme:|CCB-Musikkalender|Gulbenkian-Kalender|Programm und Tickets ansehen|Programm ansehen|Redaktionelle Auswahl von STUDIOS B6L. Zuletzt aktualisiert:|Konzerte in {city}|Salve Regina anhören|Internationaler Konzertkalender|STUDIOS-B6L-Newsletter|Konzerttitel, Spielstätten und Beschreibungen bleiben in ihrer Veröffentlichungssprache.|Navigation|Sprache wählen',
    ja: 'リスボン|バルセロナ|{city}のクラシック音楽コンサート|{city}の公演ガイド|クラシック音楽の生演奏を厳選。今後の公演を先に、終了した公演をアーカイブに掲載しています。|室内楽リサイタルから合唱曲、交響曲まで、クラシック音楽の生演奏を3公演ご紹介します。|コンサートとチケット|今後の公演|現地時刻と空席状況は主催者に直接ご確認ください。|終了した公演|プログラムのアーカイブです。公演は終了しています。|このガイドで新たに確定した公演はありません。公式の日程をご覧ください。|CCB音楽公演カレンダー|グルベンキアン公演カレンダー|プログラムとチケットを見る|プログラムを見る|STUDIOS B6L 編集部の選定。最終更新：|{city}のコンサート|Salve Reginaを聴く|世界のコンサートガイド|STUDIOS B6Lニュースレター|公演名、会場名、概要は掲載時の言語のまま表示します。|ページナビゲーション|言語を選択',
    zh: '里斯本|巴塞罗那|{city}古典音乐会|{city}演出指南|精选古典音乐现场演出。即将举行的音乐会优先显示，往期演出可在存档中查看。|三场古典音乐现场演出推荐，从室内乐独奏音乐会到合唱和交响曲目。|演出与购票|即将举行的演出|请直接向主办方确认当地时间和余票。|往期演出|节目存档。以下演出日期已过。|本精选目前没有新确认的演出。请查看官方节目：|CCB音乐日程|古尔本基安演出日程|查看节目与门票|查看节目|STUDIOS B6L 编辑精选。最后更新：|{city}的音乐会|收听 Salve Regina|全球音乐会指南|STUDIOS B6L 电子通讯|演出名称、场馆及简介均保留发布时所用的语言。|页面导航|选择语言',
    ar: 'لشبونة|برشلونة|حفلات الموسيقى الكلاسيكية في {city}|دليل الحفلات في {city}|مختارات من حفلات الموسيقى الكلاسيكية الحية. تظهر الحفلات القادمة أولاً، وتبقى الحفلات السابقة في الأرشيف.|ثلاثة اقتراحات للاستماع إلى الموسيقى الكلاسيكية الحية، من موسيقى الحجرة إلى الأعمال الكورالية والسيمفونية.|الحفلات والتذاكر|الحفلات القادمة|تحقّق من المواعيد المحلية وتوفّر التذاكر مباشرةً مع الجهة المنظمة.|الحفلات السابقة|أرشيف البرامج. هذه المواعيد قد مضت.|لا توجد حفلات قادمة مؤكدة في هذه القائمة. راجع البرامج الرسمية:|جدول حفلات CCB|جدول حفلات غولبنكيان|عرض البرنامج والتذاكر|عرض البرنامج|مختارات هيئة تحرير STUDIOS B6L. آخر تحديث:|الحفلات في {city}|استمع إلى Salve Regina|الدليل الدولي للحفلات|النشرة الإخبارية لـ STUDIOS B6L|تظل أسماء الحفلات والقاعات وأوصافها باللغة التي نُشرت بها.|التنقّل|اختر اللغة',
    ru: 'Лиссабоне|Барселоне|Концерты классической музыки в {city}|Концертная афиша в {city}|Подборка живых концертов классической музыки. Предстоящие концерты показаны первыми, прошедшие даты сохранены в архиве.|Три концерта классической музыки: от камерного вечера до хорового и симфонического репертуара.|Концерты и билеты|Предстоящие концерты|Уточняйте местное время и наличие билетов напрямую у организатора.|Прошедшие концерты|Архив программ. Эти концерты уже прошли.|В этой подборке пока нет подтверждённых предстоящих концертов. Смотрите официальные программы:|Музыкальная афиша CCB|Афиша Гюльбенкяна|Смотреть программу и билеты|Смотреть программу|Редакционная подборка STUDIOS B6L. Последнее обновление:|Концерты в {city}|Послушать Salve Regina|Международная концертная афиша|Рассылка STUDIOS B6L|Названия концертов и площадок, а также описания сохранены на языке публикации.|Навигация|Выбрать язык',
    uk: 'Лісабоні|Барселоні|Концерти класичної музики в {city}|Концертна афіша в {city}|Добірка живих концертів класичної музики. Майбутні концерти показано першими, а минулі дати збережено в архіві.|Три концерти класичної музики: від камерного концерту до хорового й симфонічного репертуару.|Концерти та квитки|Майбутні концерти|Уточнюйте місцевий час і наявність квитків безпосередньо в організатора.|Минулі концерти|Архів програм. Ці концерти вже відбулися.|У цій добірці поки немає підтверджених майбутніх концертів. Перегляньте офіційні програми:|Музична афіша CCB|Афіша Гюльбенкяна|Переглянути програму й квитки|Переглянути програму|Редакційна добірка STUDIOS B6L. Останнє оновлення:|Концерти в {city}|Послухати Salve Regina|Міжнародна концертна афіша|Розсилка STUDIOS B6L|Назви концертів і залів та їхні описи збережено мовою публікації.|Навігація|Обрати мову'
  };
  const names = {pt:'🇵🇹 Português',en:'🇬🇧 English',es:'🇪🇸 Español',fr:'🇫🇷 Français',de:'🇩🇪 Deutsch',ja:'🇯🇵 日本語',zh:'🇨🇳 简体中文',ar:'🇸🇦 العربية',ru:'🇷🇺 Русский',uk:'🇺🇦 Українська'};
  const root = document.documentElement;
  const lisbon = root.dataset.concertCity === 'lisboa';
  const source = lisbon ? 'pt' : 'es';
  const zone = lisbon ? 'Europe/Lisbon' : 'Europe/Madrid';
  const cityIndex = lisbon ? 0 : 1;
  const picker = document.getElementById('b6l-city-concert-language');
  let preference;
  try { preference = localStorage.getItem('b6l-language-manual'); } catch {}
  const valid = lang => Object.hasOwn(copy, lang);
  const explicit = new URLSearchParams(location.search).get('lang');
  const canonical = [...document.querySelectorAll('[data-city-local-link]')].map(link => {
    const url = new URL(link.getAttribute('href'), location.href);
    return [link,url];
  });
  const nativeTimes = [...document.querySelectorAll('article time[datetime]')].map(time => [time,time.textContent]);
  const nativeLabels = new Map([...document.querySelectorAll('[data-city-i18n]')].map(node=>[node,node.textContent]));
  const foot = document.querySelector('[data-city-updated]');
  const originalFoot = foot.textContent;
  const originalTitle = document.title;
  for (const [value,name] of Object.entries(names)) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = name;
    option.lang = value === 'zh' ? 'zh-Hans' : value;
    picker.append(option);
  }
  const langChoice = [explicit,preference,source].find(valid);
  const place = (phrase, city) => phrase.replace('{city}',city);
  function render(lang) {
    const t = copy[lang].split('|');
    const locale = lang === 'zh' ? 'zh-Hans' : lang;
    const original = lang === source;
    const dateOnly = new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:zone});
    const dateTime = new Intl.DateTimeFormat(locale,{dateStyle:'long',timeStyle:'short',timeZone:zone});
    const onlyTime = new Intl.DateTimeFormat(locale,{timeStyle:'short',timeZone:zone});
    root.lang = locale;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    picker.setAttribute('aria-label',t[23]);
    document.querySelector('header nav').setAttribute('aria-label',t[22]);
    document.title = original ? originalTitle : place(t[2],t[cityIndex]) + ' | STUDIOS B6L';
    for (const [node, label] of nativeLabels) {
      const n = Number(node.dataset.cityI18n);
      if (node.matches('[data-city-source-note]')) {
        node.hidden = original;
        node.textContent = t[n];
      } else {
        node.textContent = original ? label : place(t[n],t[n===17 ? 1-cityIndex : cityIndex]);
      }
    }
    for (const [time,label] of nativeTimes) {
      const date = new Date(time.getAttribute('datetime'));
      const formatter = time.getAttribute('data-city-time') === 'only' ? onlyTime : dateTime;
      time.textContent = original || !Number.isFinite(date.valueOf()) ? label : formatter.format(date);
    }
    const join = document.querySelector('[data-city-time-and]');
    if (join) join.textContent = original ? ' e ' : ' · ';
    foot.textContent = original ? originalFoot : t[16] + ' ' + dateOnly.format(new Date(foot.dataset.cityUpdated));
    for (const [link, sourceUrl] of canonical) {
      const url = new URL(sourceUrl);
      url.searchParams.set('lang',lang);
      link.setAttribute('href',url.pathname+url.search+url.hash);
      if (link.hasAttribute('hreflang')) link.setAttribute('hreflang',locale);
    }
  }
  picker.value = langChoice;
  picker.hidden = false;
  picker.addEventListener('change', () => {
    if (!valid(picker.value)) return;
    const next = new URL(location.href);
    next.searchParams.set('lang',picker.value);
    history.replaceState(history.state,'',next);
    try { localStorage.setItem('b6l-language-manual', picker.value); } catch {}
    render(picker.value);
  });
  render(langChoice);
})();
