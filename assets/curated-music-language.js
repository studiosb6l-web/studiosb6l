/* Translate the public music-guide shell; never change organiser text, deadlines or application access. */
(() => {
  'use strict';
  const labels = {
    en: 'Music jobs and auditions worldwide|Opportunities from external organisers, selected by STUDIOSB6L. The listed organisations, not STUDIOSB6L, make hiring decisions.|See subscription plans|Application links are reserved for active PRO, Intermediate and PRO Business subscribers.|Subscriber application links|View opportunity|URGENT|Individual listings remain in their published language.|Choose language|Voice|Double bass|Clarinet|Trombone|Piano for venues and events|Sound and technical production|Teaching|Conducting|Film, television and games|Studio and recording|Stage and touring|Hotels and resort events|Airlines and inflight entertainment|Cruise ships',
    pt: 'Vagas e audições de música no mundo|Vagas de entidades externas, selecionadas pela STUDIOSB6L. As entidades anunciam e decidem a contratação.|Ver planos de subscrição|Os links de candidatura são reservados a subscritores ativos PRO, Intermédio e PRO Business.|Candidaturas para subscritores|Ver anúncio|URGENTE|Cada anúncio mantém o idioma em que foi publicado.|Escolher idioma|Voz|Contrabaixo|Clarinete|Trombone|Piano para salas e eventos|Som e produção técnica|Ensino|Direção musical|Cinema, TV e jogos|Estúdio e gravação|Palco e digressões|Hotéis e eventos|Aviação e entretenimento a bordo|Cruzeiros',
    es: 'Empleo musical y audiciones en todo el mundo|Oportunidades de entidades externas, seleccionadas por STUDIOSB6L. Las organizaciones anunciantes toman las decisiones de contratación.|Ver planes de suscripción|Los enlaces de candidatura son exclusivos para suscriptores activos de PRO, Intermedio y PRO Business.|Enlaces de candidatura para suscriptores|Ver oportunidad|URGENTE|Cada anuncio se conserva en su idioma de publicación.|Elegir idioma|Voz|Contrabajo|Clarinete|Trombón|Piano para salas y eventos|Sonido y producción técnica|Enseñanza|Dirección musical|Cine, televisión y videojuegos|Estudio y grabación|Escenario y giras|Hoteles y eventos|Aviación y entretenimiento a bordo|Cruceros',
    fr: 'Emplois et auditions dans la musique à travers le monde|Offres d’organismes extérieurs sélectionnées par STUDIOSB6L. Les organismes qui publient les annonces prennent les décisions de recrutement.|Voir les abonnements|Les liens de candidature sont réservés aux abonnés actifs des offres PRO, Intermédiaire et PRO Business.|Liens de candidature pour les abonnés|Voir l’offre|URGENT|Chaque annonce reste dans sa langue de publication.|Choisir la langue|Voix|Contrebasse|Clarinette|Trombone|Piano pour salles et événements|Son et production technique|Enseignement|Direction musicale|Cinéma, télévision et jeux vidéo|Studio et enregistrement|Scène et tournées|Hôtels et événements|Aviation et divertissement à bord|Croisières',
    de: 'Musikjobs und Vorsingen weltweit|STUDIOSB6L wählt Ausschreibungen externer Organisationen aus. Die ausschreibenden Organisationen entscheiden über die Einstellung.|Abos ansehen|Bewerbungslinks stehen nur Personen mit aktivem PRO-, Intermediate- oder PRO-Business-Abo zur Verfügung.|Bewerbungslinks für Abonnenten|Ausschreibung ansehen|DRINGEND|Die einzelnen Ausschreibungen bleiben in ihrer veröffentlichten Sprache.|Sprache wählen|Gesang|Kontrabass|Klarinette|Posaune|Klavier für Veranstaltungsorte und Events|Ton und technische Produktion|Unterricht|Musikalische Leitung|Film, Fernsehen und Videospiele|Studio und Aufnahme|Bühne und Tournee|Hotels und Veranstaltungen|Luftfahrt und Bordunterhaltung|Kreuzfahrten',
    ja: '世界の音楽求人とオーディション|STUDIOSB6L が選んだ外部団体の募集です。採用を決定するのは掲載元の団体です。|購読プランを見る|応募リンクは、PRO、Intermediate、PRO Business の有効な契約がある方のみ利用できます。|購読者向け応募リンク|募集を見る|急募|各募集は掲載時の言語のまま表示します。|言語を選択|ボーカル|コントラバス|クラリネット|トロンボーン|会場・イベントでのピアノ演奏|音響・技術制作|教育|指揮・音楽監督|映画・テレビ・ゲーム|スタジオ・録音|舞台・ツアー|ホテル・イベント|航空・機内エンターテインメント|クルーズ',
    zh: '全球音乐职位与试镜|STUDIOSB6L 精选外部机构发布的机会。招聘决定由发布机构作出。|查看订阅方案|仅开放给订阅有效的 PRO、Intermediate 和 PRO Business 用户使用申请链接。|订阅用户申请链接|查看机会|紧急|各条招聘信息保留发布时所用的语言。|选择语言|声乐|低音提琴|单簧管|长号|场馆与活动钢琴演奏|音响与技术制作|教学|指挥与音乐指导|电影、电视与游戏|录音室与录音|舞台与巡演|酒店与活动|航空与机上娱乐|邮轮',
    ar: 'وظائف الموسيقى وتجارب الأداء حول العالم|فرص من جهات خارجية اختارتها STUDIOSB6L. وتتخذ جهات الإعلان قرارات التوظيف.|عرض خطط الاشتراك|روابط التقديم متاحة للمشتركين النشطين في PRO وIntermediate وPRO Business فقط.|روابط التقديم للمشتركين|عرض الفرصة|عاجل|تُعرض الإعلانات الفردية باللغة التي نُشرت بها.|اختر اللغة|الغناء|الكونترباص|الكلارينيت|الترومبون|عزف البيانو في القاعات والفعاليات|الصوت والإنتاج التقني|التدريس|القيادة الموسيقية|السينما والتلفزيون والألعاب|الاستوديو والتسجيل|المسرح والجولات|الفنادق والفعاليات|الطيران والترفيه على متن الطائرة|الرحلات البحرية',
    ru: 'Музыкальные вакансии и прослушивания по всему миру|STUDIOSB6L подбирает объявления сторонних организаций. Решения о найме принимают организации, разместившие объявления.|Посмотреть планы подписки|Ссылки для отклика доступны только при активной подписке PRO, Intermediate или PRO Business.|Ссылки для отклика для подписчиков|Посмотреть объявление|СРОЧНО|Каждое объявление остаётся на языке публикации.|Выбрать язык|Вокал|Контрабас|Кларнет|Тромбон|Фортепиано для площадок и мероприятий|Звук и техническое производство|Преподавание|Дирижирование и музыкальное руководство|Кино, телевидение и игры|Студия и звукозапись|Сцена и гастроли|Отели и мероприятия|Авиация и развлечения на борту|Круизы',
    uk: 'Музичні вакансії та прослуховування в усьому світі|STUDIOSB6L добирає оголошення сторонніх організацій. Рішення про працевлаштування ухвалюють організації, які опублікували оголошення.|Переглянути плани підписки|Посилання для подання заявок доступні лише з активною підпискою PRO, Intermediate або PRO Business.|Посилання для подання заявок для підписників|Переглянути оголошення|ТЕРМІНОВО|Кожне оголошення залишається мовою публікації.|Обрати мову|Вокал|Контрабас|Кларнет|Тромбон|Фортепіано для залів і заходів|Звук і технічне виробництво|Викладання|Диригування й музичне керівництво|Кіно, телебачення та ігри|Студія й звукозапис|Сцена й гастролі|Готелі й заходи|Авіація та розваги на борту|Круїзи'
  };
  const names = {en:'English',pt:'Português',es:'Español',fr:'Français',de:'Deutsch',ja:'日本語',zh:'简体中文',ar:'العربية',ru:'Русский',uk:'Українська'};
  const root = document.documentElement;
  const source = root.lang === 'pt' ? 'pt' : 'en';
  const explicit = new URLSearchParams(location.search).get('lang');
  let preference;
  try { preference = localStorage.getItem('b6l-language-manual'); } catch {}
  const lang = [explicit, preference].find(candidate => Object.hasOwn(labels, candidate)) || source;
  const t = labels[lang].split('|');
  window.b6lCuratedUrgent = t[6];
  root.lang = lang === 'zh' ? 'zh-Hans' : lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t[0] + ' | STUDIOSB6L';
  const set = (selector, index) => {
    document.querySelectorAll(selector).forEach(node => { node.textContent = t[index]; });
  };
  if (lang !== source) {
    set('main > h1',0);
    set('main > p:nth-of-type(1)',1);
    set('main > p:nth-of-type(2) > a',2);
    set('main > p:nth-of-type(4)',3);
    set('main > a.cta',4);
    set('main [data-opportunity-detail]',5);
    const sections = ['voice','db','cl','tb','pno','aud','teach','cond','film','stu','stage','hot','air','cruise'];
    sections.forEach((id,index) => set(`main > p a[href="#${id}"], main > section#${id} > h2`,9 + index));
    // The title, pay, date and source text of each opening are unchanged.
    document.querySelectorAll('main article').forEach(article => { article.lang = source; article.dir = 'ltr'; });
    document.querySelectorAll('main article a[data-opportunity-detail]').forEach(link => { link.lang = root.lang; link.dir = 'auto'; });
    const note = document.querySelector('[data-curated-language-note]');
    note.textContent = t[7];
    note.hidden = false;
  }
  const header = document.querySelector('main > nav');
  const menu = document.getElementById('b6l-curated-language');
  menu.setAttribute('aria-label', t[8]);
  for (const [value,name] of Object.entries(names)) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = name;
    option.lang = value === 'zh' ? 'zh-Hans' : value;
    menu.append(option);
  }
  menu.value = lang;
  menu.hidden = false;
  header.querySelector('a:nth-of-type(2)').hidden = true;
  const back = header.querySelector('a');
  const destination = new URL(back.href);
  destination.pathname = lang === 'pt' ? '/oportunidades/pt/' : '/oportunidades/';
  destination.searchParams.set('lang', lang);
  back.href = destination.href;
  menu.addEventListener('change', () => {
    if (!Object.hasOwn(labels, menu.value)) return;
    const next = new URL(location.href);
    if (menu.value === 'pt') next.pathname = '/oportunidades/musica/pt/';
    else if (menu.value === 'en') next.pathname = '/oportunidades/musica/';
    next.searchParams.set('lang', menu.value);
    try { localStorage.setItem('b6l-language-manual', menu.value); } catch {}
    location.assign(next.href);
  });
})();
