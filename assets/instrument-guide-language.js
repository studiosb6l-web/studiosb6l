/* Localized browsing controls for the same product categories and retailer links. */
(() => {
  'use strict';
  const copy = {
    pt: 'Instrumentos musicais e equipamento de estúdio|Loja de música|Loja de instrumentos|Do primeiro instrumento ao estúdio profissional: encontra a categoria certa e continua a compra numa loja especializada.|Encontrar equipamento|Ex.: piano, guitarra, microfone, violino...|Ir para categorias|Pianos e teclados|Guitarras e baixos|Bateria e percussão|Estúdio e produção|Microfones e voz|Auscultadores e monitorização|Instrumentos de orquestra|Acessórios musicais|Categorias encontradas|Não encontrámos essa categoria. Experimenta outro termo.|Ver na Gear4music',
    en: 'Musical instruments and studio equipment|Music store|Instrument store|Find the right category, from your first instrument to professional studio equipment, then continue with the specialist retailer.|Find equipment|E.g. piano, guitar, microphone, violin…|Go to categories|Pianos and keyboards|Guitars and basses|Drums and percussion|Studio and production|Microphones and vocals|Headphones and monitoring|Orchestral instruments|Music accessories|Matching categories|No matching category. Try another search term.|View at Gear4music',
    es: 'Instrumentos musicales y equipo de estudio|Tienda de música|Tienda de instrumentos|Encuentra la categoría adecuada, desde tu primer instrumento hasta el equipo de estudio profesional, y continúa en la tienda especializada.|Buscar equipo|Ej.: piano, guitarra, micrófono, violín…|Ir a las categorías|Pianos y teclados|Guitarras y bajos|Baterías y percusión|Estudio y producción|Micrófonos y voz|Auriculares y monitorización|Instrumentos de orquesta|Accesorios musicales|Categorías encontradas|No encontramos esa categoría. Prueba otro término.|Ver en Gear4music',
    fr: 'Instruments de musique et matériel de studio|Boutique musicale|Boutique d’instruments|Trouvez la catégorie qui vous convient, du premier instrument au matériel de studio professionnel, puis poursuivez chez le revendeur spécialisé.|Chercher du matériel|Ex. : piano, guitare, micro, violon…|Aller aux catégories|Pianos et claviers|Guitares et basses|Batteries et percussions|Studio et production|Microphones et voix|Casques et écoute de contrôle|Instruments d’orchestre|Accessoires musicaux|Catégories trouvées|Aucune catégorie correspondante. Essayez un autre terme.|Voir sur Gear4music',
    de: 'Musikinstrumente und Studioequipment|Musikshop|Instrumentenshop|Finde die passende Kategorie, vom ersten Instrument bis zur professionellen Studioausrüstung, und kaufe beim Fachhändler ein.|Equipment suchen|Z. B. Klavier, Gitarre, Mikrofon, Violine…|Zu den Kategorien|Klaviere und Keyboards|Gitarren und Bässe|Schlagzeug und Percussion|Studio und Produktion|Mikrofone und Gesang|Kopfhörer und Monitoring|Orchesterinstrumente|Musikzubehör|Passende Kategorien|Keine passende Kategorie. Versuche einen anderen Suchbegriff.|Bei Gear4music ansehen',
    ja: '楽器とスタジオ機材|音楽ストア|楽器ストア|初めての楽器からプロ向けのスタジオ機材まで、目的に合うカテゴリを選び、専門店へお進みください。|機材を探す|例：ピアノ、ギター、マイク、バイオリン…|カテゴリへ移動|ピアノとキーボード|ギターとベース|ドラムと打楽器|スタジオと制作機材|マイクとボーカル|ヘッドホンとモニター|オーケストラ楽器|音楽用品|該当カテゴリ|該当するカテゴリがありません。別の語句で検索してください。|Gear4musicで見る',
    zh: '乐器与录音室设备|音乐商店|乐器商店|无论是第一件乐器还是专业录音室设备，都可先找到合适的类别，再前往专业零售商。|查找设备|例如：钢琴、吉他、麦克风、小提琴…|跳转至类别|钢琴与键盘|吉他与贝斯|鼓与打击乐器|录音室与音乐制作|麦克风与人声|耳机与监听设备|管弦乐器|音乐配件|匹配类别|未找到匹配类别。请尝试其他关键词。|在 Gear4music 查看',
    ar: 'الآلات الموسيقية ومعدات الاستوديو|متجر الموسيقى|متجر الآلات|اختر الفئة المناسبة، من أول آلة موسيقية إلى معدات الاستوديو الاحترافية، ثم تابع لدى المتجر المتخصص.|البحث عن المعدات|مثل: بيانو، غيتار، ميكروفون، كمان…|الانتقال إلى الفئات|البيانو وآلات المفاتيح|الغيتار والباس|الطبول وآلات الإيقاع|الاستوديو والإنتاج|الميكروفونات والصوت البشري|سماعات الرأس ومعدات المراقبة|آلات الأوركسترا|الملحقات الموسيقية|الفئات المطابقة|لم نجد فئة مطابقة. جرّب كلمة أخرى.|عرض على Gear4music',
    ru: 'Музыкальные инструменты и студийное оборудование|Музыкальный магазин|Магазин инструментов|Найдите нужную категорию, от первого инструмента до профессиональной студийной техники, и перейдите в специализированный магазин.|Поиск оборудования|Например: пианино, гитара, микрофон, скрипка…|Перейти к категориям|Фортепиано и клавишные|Гитары и бас-гитары|Барабаны и перкуссия|Студия и звукозапись|Микрофоны и вокал|Наушники и мониторинг|Оркестровые инструменты|Музыкальные аксессуары|Подходящие категории|Подходящая категория не найдена. Попробуйте другой запрос.|Смотреть на Gear4music',
    uk: 'Музичні інструменти й студійне обладнання|Музичний магазин|Магазин інструментів|Знайдіть потрібну категорію, від першого інструмента до професійного студійного обладнання, і перейдіть до спеціалізованого магазину.|Пошук обладнання|Наприклад: піаніно, гітара, мікрофон, скрипка…|Перейти до категорій|Фортепіано та клавішні|Гітари й бас-гітари|Барабани та перкусія|Студія й звукозапис|Мікрофони й вокал|Навушники й моніторинг|Оркестрові інструменти|Музичні аксесуари|Відповідні категорії|Відповідних категорій немає. Спробуйте інший запит.|Переглянути на Gear4music'
  };
  const query = new URLSearchParams(location.search);
  let preference;
  try { preference = localStorage.getItem('b6l-language-manual'); } catch {}
  const lang = [query.get('lang'), preference].find(candidate => Object.hasOwn(copy, candidate)) || 'pt';
  if (lang === 'pt') return;
  const labels = copy[lang].split('|');
  const locale = lang === 'zh' ? 'zh-Hans' : lang;
  const set = (selector, text) => { document.querySelector(selector).textContent = text; };
  document.documentElement.lang = locale;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = labels[0] + ' | STUDIOSB6L';
  set('.shop-hero h1', labels[0]);
  set('header.top a:not(.brand)', labels[1]);
  set('.shop-eyebrow', 'STUDIOSB6L · ' + labels[2]);
  set('.shop-hero .lead', labels[3]);
  set('label[for="shop-search"] strong', labels[4]);
  document.querySelector('#shop-search').placeholder = labels[5];
  document.querySelector('.shop-nav').setAttribute('aria-label', labels[6]);
  const cards = [...document.querySelectorAll('.shop-card')];
  const shortcuts = [...document.querySelectorAll('.shop-nav a')];
  const guitarLinks = {
    en:['Guitars','Bass guitars'], es:['Guitarras','Bajos'],fr:['Guitares','Basses'],
    de:['Gitarren','Bässe'],ja:['ギター','ベース'],zh:['吉他','贝斯'],
    ar:['الغيتار','غيتار الباس'],ru:['Гитары','Бас-гитары'],uk:['Гітари','Бас-гітари']
  };
  cards.forEach((card, index) => {
    const title = labels[7 + index];
    card.querySelector('h2').textContent = title;
    shortcuts[index].textContent = card.querySelector('.shop-icon').textContent + ' ' + title;
    card.querySelectorAll('.actions a.button').forEach((button, position) => {
      const target = card.id === 'guitarras' ? guitarLinks[lang][position] : title;
      button.textContent = (card.id === 'guitarras' ? target : labels[17]) + ' ↗';
      button.setAttribute('aria-label', labels[17] + ': ' + target);
    });
  });
  set('#shop-empty', labels[16]);
  for (const node of document.querySelectorAll('.shop-note, .shop-card > p, .shop-faq, .related, .shop-footer')) node.lang = 'pt';
  window.b6lInstrumentCount = count => labels[15] + ': ' + new Intl.NumberFormat(locale).format(count);
})();
