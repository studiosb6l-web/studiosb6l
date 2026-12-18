/* Localise the controls, not the underlying recording or editorial copy. */
(() => {
  'use strict';
  if (!/^\/(?:obras|en\/works)\/[^/]+\/(?:index\.html)?$/.test(location.pathname)) return;

  const keys = 'language navigation related listen share shareHint facebookHint copy copyFor shareOn native direct directTo copied copiedFor manual catalogue rxCatalogue rxNav rxList prev next desk openDesk player before chooseScene trackList trackPage listenOn openOn collection wave guide spectrum spectrogram dynamics balance pulse level advanced compare clip'.split(' ');
  const strings = {
    pt: 'Escolher idioma|Navegação|Para continuar a ouvir|Ouvir a gravação|Partilhar esta obra|Escolhe uma rede para copiar a ligação e colá-la onde quiseres.|O Facebook abre a partilha com a ligação desta página. Também podes copiar a ligação.|Copiar ligação|Copiar ligação para {name}|Partilhar no {name}|Partilhar pelo dispositivo|Mostrar ligação direta|Ligação direta desta obra|Ligação copiada.|Ligação copiada para partilhar no {name}.|A ligação está selecionada. Copia-a manualmente.|Catálogo musical|Catálogo Raio-X|Navegar pela lista Raio-X|Lista Raio-X|Anterior|Obra seguinte|Mesa de Estúdio|Abrir Mesa de Estúdio|Voltar ao leitor|Antes de ouvires|Escolhe uma cena|Ouve faixa a faixa|Página da gravação|Ouvir em {name}|Abrir no {name}|Coleção de cenas|Forma de onda|Guia de escuta|Espectro de frequências|Espectrograma|Dinâmica da obra|Balanço estéreo|Pulsação e ataques|Nível sonoro|Análise avançada · mais quatro gráficos|Comparar duas passagens|Ouvir {name}',
    en: 'Choose language|Navigation|Listen next|Listen to the recording|Share this recording|Choose a network to copy the link, then paste it where you want to share.|Facebook opens a share window with this page’s link. You can also copy the link.|Copy link|Copy link for {name}|Share on {name}|Share from your device|Show direct link|Direct link to this recording|Link copied.|Link copied to share on {name}.|The link is selected. Copy it manually.|Music catalogue|Raio-X catalogue|Navigate the Raio-X list|Raio-X list|Previous|Next work|Studio Desk|Open Studio Desk|Back to the player|Before you listen|Choose a scene|Listen track by track|Recording page|Listen on {name}|Open on {name}|Scene collection|Waveform|Listening guide|Frequency spectrum|Spectrogram|Recording dynamics|Stereo balance|Pulse and attacks|Sound level|Advanced analysis · four more charts|Compare two passages|Listen to {name}',
    es: 'Elegir idioma|Navegación|Sigue escuchando|Escuchar la grabación|Compartir esta grabación|Elige una red para copiar el enlace y pegarlo donde quieras compartirlo.|Facebook abre una ventana para compartir el enlace de esta página. También puedes copiarlo.|Copiar enlace|Copiar enlace para {name}|Compartir en {name}|Compartir desde el dispositivo|Mostrar enlace directo|Enlace directo a esta grabación|Enlace copiado.|Enlace copiado para compartir en {name}.|El enlace está seleccionado. Cópialo manualmente.|Catálogo musical|Catálogo Raio-X|Navegar por la lista de Raio-X|Lista de Raio-X|Anterior|Siguiente obra|Mesa de estudio|Abrir la mesa de estudio|Volver al reproductor|Antes de escuchar|Elige una escena|Escuchar pista por pista|Página de la grabación|Escuchar en {name}|Abrir en {name}|Colección de escenas|Forma de onda|Guía de escucha|Espectro de frecuencias|Espectrograma|Dinámica de la grabación|Balance estéreo|Pulso y ataques|Nivel sonoro|Análisis avanzado · cuatro gráficos más|Comparar dos pasajes|Escuchar {name}',
    fr: 'Choisir la langue|Navigation|Poursuivre l’écoute|Écouter l’enregistrement|Partager cet enregistrement|Choisissez un réseau pour copier le lien, puis collez-le là où vous souhaitez le partager.|Facebook ouvre une fenêtre de partage avec le lien de cette page. Vous pouvez aussi copier le lien.|Copier le lien|Copier le lien pour {name}|Partager sur {name}|Partager depuis cet appareil|Afficher le lien direct|Lien direct vers cet enregistrement|Lien copié.|Lien copié pour le partager sur {name}.|Le lien est sélectionné. Copiez-le manuellement.|Catalogue musical|Catalogue Raio-X|Parcourir la liste Raio-X|Liste Raio-X|Précédent|Œuvre suivante|Console de studio|Ouvrir la console de studio|Revenir au lecteur|Avant l’écoute|Choisir une scène|Écouter piste par piste|Page de l’enregistrement|Écouter sur {name}|Ouvrir dans {name}|Recueil de scènes|Forme d’onde|Guide d’écoute|Spectre de fréquences|Spectrogramme|Dynamique de l’enregistrement|Balance stéréo|Pulsations et attaques|Niveau sonore|Analyse avancée · quatre graphiques supplémentaires|Comparer deux passages|Écouter {name}',
    de: 'Sprache wählen|Navigation|Weiterhören|Aufnahme anhören|Diese Aufnahme teilen|Wähle ein Netzwerk, um den Link zu kopieren, und füge ihn dort ein, wo du ihn teilen möchtest.|Facebook öffnet ein Fenster zum Teilen dieser Seite. Du kannst den Link auch kopieren.|Link kopieren|Link für {name} kopieren|Auf {name} teilen|Über dieses Gerät teilen|Direktlink anzeigen|Direktlink zu dieser Aufnahme|Link kopiert.|Link zum Teilen auf {name} kopiert.|Der Link ist markiert. Kopiere ihn manuell.|Musikkatalog|Raio-X-Katalog|Raio-X-Liste durchsuchen|Raio-X-Liste|Zurück|Nächstes Werk|Studiopult|Studiopult öffnen|Zum Player zurück|Vor dem Anhören|Szene auswählen|Titel einzeln anhören|Seite zur Aufnahme|Auf {name} anhören|In {name} öffnen|Szenensammlung|Wellenform|Hörleitfaden|Frequenzspektrum|Spektrogramm|Dynamik der Aufnahme|Stereobalance|Puls und Einschwingvorgänge|Schallpegel|Erweiterte Analyse · vier weitere Diagramme|Zwei Passagen vergleichen|{name} anhören',
    ja: '言語を選択|ナビゲーション|次に聴く|録音を聴く|この録音を共有|サービスを選んでリンクをコピーし、共有したい場所に貼り付けてください。|Facebookの共有画面にこのページのリンクが表示されます。リンクをコピーすることもできます。|リンクをコピー|{name}用にリンクをコピー|{name}で共有|端末から共有|直接リンクを表示|この録音への直接リンク|リンクをコピーしました。|{name}で共有するリンクをコピーしました。|リンクを選択しました。手動でコピーしてください。|音楽カタログ|Raio-Xカタログ|Raio-X一覧を移動|Raio-X一覧|前の作品|次の作品|スタジオデスク|スタジオデスクを開く|プレーヤーに戻る|聴く前に|シーンを選ぶ|曲ごとに聴く|録音のページ|{name}で聴く|{name}で開く|シーン集|波形|リスニングガイド|周波数スペクトル|スペクトログラム|録音のダイナミクス|ステレオバランス|拍の動きとアタック|音量レベル|詳細分析 · さらに4つのグラフ|2か所を比較|{name}を聴く',
    zh: '选择语言|导航|继续聆听|试听录音|分享这段录音|选择平台以复制链接，再将链接粘贴到想分享的位置。|Facebook 会打开分享窗口并带上此页面链接。你也可以复制链接。|复制链接|复制链接用于 {name}|分享到 {name}|通过设备分享|显示直接链接|此录音的直接链接|已复制链接。|已复制链接，可分享到 {name}。|已选中链接，请手动复制。|音乐目录|Raio-X 目录|浏览 Raio-X 列表|Raio-X 列表|上一部作品|下一部作品|录音室控制台|打开录音室控制台|返回播放器|聆听前|选择场景|逐首聆听|录音页面|在 {name} 上聆听|在 {name} 中打开|场景合集|波形|聆听指南|频率谱|时频谱图|录音动态|立体声平衡|节奏脉动与起音|音频电平|高级分析 · 另外四张图表|比较两个片段|试听 {name}',
    ar: 'اختر اللغة|التنقل|تابع الاستماع|استمع إلى التسجيل|شارك هذا التسجيل|اختر منصة لنسخ الرابط، ثم الصقه حيث تريد مشاركته.|يفتح Facebook نافذة لمشاركة رابط هذه الصفحة. يمكنك أيضًا نسخ الرابط.|نسخ الرابط|نسخ الرابط لمنصة {name}|المشاركة على {name}|المشاركة من الجهاز|عرض الرابط المباشر|رابط مباشر لهذا التسجيل|تم نسخ الرابط.|تم نسخ الرابط لمشاركته على {name}.|تم تحديد الرابط. انسخه يدويًا.|دليل الموسيقى|دليل Raio-X|تصفّح قائمة Raio-X|قائمة Raio-X|العمل السابق|العمل التالي|لوحة الاستوديو|فتح لوحة الاستوديو|العودة إلى المشغّل|قبل الاستماع|اختر مشهدًا|استمع إلى المقاطع واحدًا تلو الآخر|صفحة التسجيل|استمع على {name}|افتح في {name}|مجموعة المشاهد|شكل الموجة|دليل الاستماع|طيف الترددات|المخطط الطيفي|ديناميكيات التسجيل|توازن الستيريو|النبض وبدايات الأصوات|مستوى الصوت|تحليل متقدم · أربعة رسوم إضافية|قارن مقطعين|استمع إلى {name}',
    ru: 'Выбрать язык|Навигация|Что послушать дальше|Слушать запись|Поделиться записью|Выберите соцсеть, чтобы скопировать ссылку, и вставьте её там, где хотите поделиться.|Facebook откроет окно для публикации ссылки на эту страницу. Ссылку также можно скопировать.|Скопировать ссылку|Скопировать ссылку для {name}|Поделиться в {name}|Поделиться с устройства|Показать прямую ссылку|Прямая ссылка на запись|Ссылка скопирована.|Ссылка для публикации в {name} скопирована.|Ссылка выделена. Скопируйте её вручную.|Музыкальный каталог|Каталог Raio-X|Навигация по списку Raio-X|Список Raio-X|Предыдущее произведение|Следующее произведение|Студийный пульт|Открыть студийный пульт|Вернуться к плееру|Перед прослушиванием|Выберите сцену|Слушать по трекам|Страница записи|Слушать в {name}|Открыть в {name}|Сборник сцен|Форма волны|Путеводитель по прослушиванию|Частотный спектр|Спектрограмма|Динамика записи|Стереобаланс|Пульсация и атаки|Уровень звука|Расширенный анализ · ещё четыре графика|Сравнить два фрагмента|Слушать {name}',
    uk: 'Обрати мову|Навігація|Що послухати далі|Слухати запис|Поділитися записом|Виберіть мережу, щоб скопіювати посилання, а потім вставте його там, де хочете поділитися.|Facebook відкриє вікно поширення посилання на цю сторінку. Посилання також можна скопіювати.|Скопіювати посилання|Скопіювати посилання для {name}|Поділитися в {name}|Поділитися з пристрою|Показати пряме посилання|Пряме посилання на цей запис|Посилання скопійовано.|Посилання для поширення в {name} скопійовано.|Посилання виділено. Скопіюйте його вручну.|Музичний каталог|Каталог Raio-X|Навігація списком Raio-X|Список Raio-X|Попередній твір|Наступний твір|Студійний пульт|Відкрити студійний пульт|Повернутися до програвача|Перед прослуховуванням|Оберіть сцену|Слухати по треках|Сторінка запису|Слухати в {name}|Відкрити в {name}|Збірка сцен|Форма хвилі|Путівник для слухача|Частотний спектр|Спектрограма|Динаміка запису|Стереобаланс|Пульсація й атаки|Рівень звуку|Розширений аналіз · ще чотири графіки|Порівняти два фрагменти|Слухати {name}'
  };
  const names = {pt:'Português', en:'English', es:'Español', fr:'Français', de:'Deutsch', ja:'日本語', zh:'简体中文', ar:'العربية', ru:'Русский', uk:'Українська'};
  const more = {
    pt:['Todas as cenas desta coleção','Coleção Vivaldi','Como ler estes gráficos','Como foi medida a gravação','Como foi comparado','Ir para o leitor para começar a ouvir'],
    en:['All scenes in this collection','Vivaldi collection','How to read these charts','How the recording was measured','How the comparison was made','Go to the player to start listening'],
    es:['Todas las escenas de esta colección','Colección Vivaldi','Cómo leer estos gráficos','Cómo se midió la grabación','Cómo se hizo la comparación','Ir al reproductor para empezar a escuchar'],
    fr:['Toutes les scènes de cette collection','Collection Vivaldi','Comment lire ces graphiques','Comment l’enregistrement a été mesuré','Comment la comparaison a été faite','Accéder au lecteur pour commencer l’écoute'],
    de:['Alle Szenen dieser Sammlung','Vivaldi-Sammlung','So liest du diese Diagramme','Wie die Aufnahme gemessen wurde','Wie der Vergleich durchgeführt wurde','Zum Player gehen und anhören'],
    ja:['このコレクションのすべての場面','ヴィヴァルディ作品集','グラフの読み方','録音の測定方法','比較の方法','プレーヤーに移動して聴く'],
    zh:['此合集中的所有场景','维瓦尔第作品集','如何阅读这些图表','录音的测量方法','比较方法','前往播放器开始收听'],
    ar:['جميع مشاهد هذه المجموعة','مجموعة فيفالدي','كيفية قراءة هذه الرسوم البيانية','كيف جرى قياس التسجيل','كيف أُجريت المقارنة','انتقل إلى المشغّل لبدء الاستماع'],
    ru:['Все сцены этой коллекции','Коллекция Вивальди','Как читать эти графики','Как проводились измерения записи','Как проводилось сравнение','Перейти к проигрывателю и начать прослушивание'],
    uk:['Усі сцени цієї збірки','Збірка Вівальді','Як читати ці графіки','Як вимірювали запис','Як проводили порівняння','Перейти до програвача й почати прослуховування']
  };
  const controls = new Map();
  for (const language of ['pt','en']) more[language].forEach((name,index)=>controls.set(name,index));
  const localeHome = new Set(['ja','zh','ar','ru','uk']);
  const source = location.pathname.startsWith('/en/') ? 'en' : 'pt';
  const params = new URLSearchParams(location.search);
  let preference = params.get('lang');
  if (!Object.hasOwn(strings, preference)) {
    try { preference = localStorage.getItem('b6l-language-manual'); } catch {}
  }
  const locale = Object.hasOwn(strings, preference) ? preference : source;

  function addContext(url, language) {
    url.searchParams.set('lang',language);
    if (params.get('view')==='mobile') url.searchParams.set('view','mobile');
    return url;
  }

  function localizeCommonControl(node) {
    if (node.hasAttribute('data-studio-copy')) return; // Owned by rx-studio-language.js.
    const index=controls.get(node.textContent.trim());
    if (index===undefined) return;
    mark(node);
    node.textContent=more[locale][index];
  }
  const phrases = Object.fromEntries(strings[locale].split('|').map((value,i) => [keys[i], value]));
  const say = (key, name='') => phrases[key].replace('{name}', name);
  window.b6lEditorialWorkCopy = { say, locale };

  function mark(node) {
    if (!node) return;
    node.lang = locale;
    if (locale === 'ar') node.dir = 'rtl';
  }
  function plain(node,key,name) {
    if (!node) return;
    mark(node);
    node.textContent = say(key,name);
  }
  function label(node,key,name) {
    if (!node) return;
    mark(node);
    node.setAttribute('aria-label', say(key,name));
  }

  // The two standalone Samba pages use the catalogue's existing ten-language share widget.
  // Leave their editorial text in its authored language while allowing the widget to read the UI locale.
  const staticShare = document.querySelector('[data-b6l-static-share]');
  if (staticShare) {
    document.body.lang = document.documentElement.lang;
    document.documentElement.lang = locale;
    mark(staticShare);
  }

  const nav = document.querySelector('header nav') || document.querySelector('header');
  if (nav) {
    if (nav.tagName === 'NAV') label(nav,'navigation');
    const picker = document.createElement('select');
    picker.id = 'b6l-editorial-work-language';
    picker.className = 'b6l-unified-language-picker';
    label(picker,'language');
    for (const [value,name] of Object.entries(names)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = name;
      option.lang = value;
      picker.append(option);
    }
    const alternates = new Map();
    for (const node of document.querySelectorAll('link[rel="alternate"][hreflang], a[hreflang][href]')) {
      const alternate = node.hreflang;
      if (!['pt','en'].includes(alternate)) continue;
      const url = new URL(node.href);
      if ((url.origin === location.origin || url.origin === 'https://www.studiosb6l.com') && /^\/(?:obras|en\/works)\/[^/]+\/$/.test(url.pathname)) {
        alternates.set(alternate, url.pathname);
      }
    }
    picker.value = locale;
    picker.addEventListener('change', () => {
      const next = new URL(location.href);
      if (alternates.has(picker.value)) next.pathname = alternates.get(picker.value);
      next.searchParams.set('lang', picker.value);
      try {
        for (const key of ['b6l-language-manual','b6l-language','b6l-lang']) localStorage.setItem(key,picker.value);
      } catch {}
      location.assign(next.href);
    });
    nav.append(picker);
    if (!document.querySelector('link[href^="/assets/unified-language-picker.css"]')) {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = '/assets/unified-language-picker.css?v=1';
      document.head.append(style);
    }
  }

  // UI locale travels through links without altering the linked media, anchors or editorial source.
  for (const a of document.querySelectorAll('a[href]')) {
    if (a.hasAttribute('download')) continue;
    const url = new URL(a.href);
    if (a.hasAttribute('hreflang')) {
      // Authored alternate links should explicitly choose their own language.
      if (url.origin === location.origin && Object.hasOwn(strings,a.hreflang)) {
        const anchor = location.hash.slice(1);
        if (!url.hash && ['listen','share-work','tracks-title'].includes(anchor) && document.getElementById(anchor)) url.hash = location.hash;
        a.href = addContext(url,a.hreflang).href;
      }
      continue;
    }
    // Preserve in-page jumps and the selected mobile presentation across recording routes.
    if (!a.getAttribute('href').startsWith('#') && url.origin === location.origin &&
        /^\/(?:$|(?:catalogue|music-store)\.html$|(?:raio-x|label|ouvir|obras|en\/works|concertos)\/)/.test(url.pathname)) {
      if (url.pathname === '/' && localeHome.has(locale)) url.pathname='/'+locale+'.html';
      a.href = addContext(url,locale).href;
    }
    const text = a.textContent.trim();
    const listening = text.match(/^(Ouvir em|Listen on|Abrir no|Open on) (SoundCloud|Spotify|Amazon Music|Qobuz|YouTube Music)$/);
    if (listening) plain(a,/Abrir|Open/.test(listening[1])?'openOn':'listenOn',listening[2]);
    else if (/^(Catálogo musical|Music catalogue)$/.test(text)) plain(a,'catalogue');
    else if (/^(Explorar o catálogo|Explore the catalogue|Explore the catalog)$/.test(text)) plain(a,'catalogue');
    else if (/^(Página da gravação|Recording page)$/.test(text)) plain(a,'trackPage');
    else if (/^(Ligação direta|Direct link)$/.test(text)) {
      const detail = a.getAttribute('aria-label')?.split(' · ')[1];
      plain(a,'direct');
      if (detail) a.setAttribute('aria-label', say('direct')+' · '+detail);
    } else if (text==='Abrir Mesa de Estúdio') plain(a,'openDesk');
    else localizeCommonControl(a);
  }

  for (const [selector,key] of [
    ['#listen','listen'], ['main a[href="#share-work"]','share'], ['.rx-catalog-shortcut','rxCatalogue'],
    ['[data-rx-nav="prev"]','prev'], ['[data-rx-nav="catalogue"]','rxList'], ['[data-rx-nav="next"]','next'],
    ['#analysis-title','desk'], ['.rx-desk-title a[href="#listen"]','player'], ['#tracks-title','trackList']
  ]) for (const el of document.querySelectorAll(selector)) plain(el,key);
  const headings = {'Antes de ouvires':'before', 'Before you listen':'before', 'Escolhe uma cena':'chooseScene', 'Choose a scene':'chooseScene', 'Comparar duas passagens':'compare', 'Análise avançada · mais quatro gráficos':'advanced'};
  for (const el of document.querySelectorAll('main h2,main summary')) {
    const key = headings[el.textContent.trim()];
    if (key) plain(el,key);
    else if (el.tagName==='SUMMARY') localizeCommonControl(el);
  }

  for (const el of document.querySelectorAll('nav.related[aria-label]')) label(el,'related');
  for (const el of document.querySelectorAll('.rx-work-nav')) label(el,'rxNav');
  const chartNames = {1:'wave',2:'guide',4:'spectrum',5:'spectrogram',6:'dynamics',7:'balance',8:'pulse',9:'level'};
  for (const el of document.querySelectorAll('#work-analysis .analysis-card > h3:not([data-studio-copy])')) {
    const number = el.textContent.match(/^(\d+) ·/)?.[1];
    if (!chartNames[number]) continue;
    mark(el);
    el.textContent = number+' · '+say(chartNames[number]);
  }
  for (const el of document.querySelectorAll('[data-rx-clip]')) {
    const match = el.textContent.trim().match(/^(?:Ouvir|Listen) ([AB]) · (.*)$/);
    if (!match) continue;
    mark(el);
    el.textContent = say('clip',match[1])+' · '+match[2].replace(/\s+(?:a|to)\s+/,'–');
  }

  for (const button of document.querySelectorAll('button[data-share-track]')) {
    const title = button.getAttribute('aria-label')?.split(' · ')[1];
    plain(button,'copy');
    button.setAttribute('aria-label', say('copy')+(title?' · '+title:''));
    button.dataset.copySuccess = say('copied');
    button.dataset.copyError = {
      pt:'Podes copiar o endereço da barra do navegador.', en:'You can copy the address from the browser’s address bar.',
      es:'Puedes copiar el enlace de la barra de direcciones.', fr:'Vous pouvez copier le lien depuis la barre d’adresse.',
      de:'Du kannst den Link aus der Adressleiste kopieren.', ja:'アドレスバーからリンクをコピーできます。',
      zh:'可从浏览器地址栏复制链接。', ar:'يمكنك نسخ الرابط من شريط عناوين المتصفح.',
      ru:'Ссылку можно скопировать из адресной строки.', uk:'Посилання можна скопіювати з адресного рядка.'
    }[locale];
  }
  mark(document.querySelector('#copy-status'));

  for (const section of document.querySelectorAll('[data-work-share]')) {
    plain(section.querySelector('#share-work'),'share');
    plain(section.querySelector('p.fine:not([role])'),section.querySelector('a[href*="facebook.com/sharer"]')?'facebookHint':'shareHint');
    plain(section.querySelector('summary'),'direct');
    label(section.querySelector('[data-work-link]'),'directTo');
    for (const a of section.querySelectorAll('a[href*="facebook.com/sharer"]')) label(a,'shareOn','Facebook');
    for (const button of section.querySelectorAll('[data-copy]')) {
      if (button.dataset.copy) label(button,'copyFor',button.dataset.copy);
      else plain(button,'copy');
    }
    plain(section.querySelector('[data-native-share]'),'native');
    mark(section.querySelector('[role="status"]'));
  }
})();
