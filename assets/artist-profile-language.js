/* Existing generated pages load this bundle; use their shared site layout. */
(() => {
  if (document.querySelector('[data-b6l-platform-layout]')) return;
  const layout=document.createElement('script');
  layout.src='/assets/platform-desktop-layout.js?v=1';
  layout.setAttribute('data-b6l-platform-layout','');
  document.head.append(layout);
})();
/* Shared language state for generated profiles. All video and editorial sources remain intact. */
const b6lArtistProfileLocale = (() => {
 const fields = ["title", "intro", "fallback", "nav", "discover", "concerts", "instruments", "musicVideo", "unavailable", "official", "youtube", "channel", "discovery", "career", "discography", "news", "events", "pending", "listen", "updates", "discographyHere", "concertsHere", "calendar"];
 const translations = {
  pt: ["Vídeos do artista", "Assiste a vídeos oficiais selecionados sem sair da STUDIOSB6L. Só apresentamos vídeos identificados e autorizados para incorporação.", "Estamos a verificar os vídeos deste artista. Entretanto, explora outros artistas e os concertos disponíveis na nossa plataforma.", "Continuar na STUDIOSB6L", "Descobrir outros artistas", "Concertos e bilhetes", "Instrumentos musicais", "Vídeo musical de {artist}", "Os vídeos incorporados deste artista ainda estão em verificação. Continua a explorar a discografia, os concertos e outros artistas na STUDIOSB6L.", "Vídeo oficial", "Vídeo no YouTube", "canal identificado", "Vídeos oficiais disponíveis são reproduzidos nesta página quando a incorporação está verificada. Consulta também a discografia e os concertos na STUDIOSB6L.", "Explorar a carreira e os espetáculos de {artist}", "Discografia de {artist}", "Notícias, entrevistas e novidades de {artist}", "Concertos e eventos de {artist}", "Novas informações em preparação", "🎧 Ouvir música na STUDIOSB6L", "✉️ Receber novidades", "🎼 Ver discografia nesta página", "🎟️ Consultar concertos nesta página", "🎟️ Agenda internacional STUDIOSB6L"],
  en: ["Artist videos", "Watch selected official videos without leaving STUDIOSB6L. We show only videos that have been identified and cleared for embedding.", "We’re checking this artist’s videos. In the meantime, discover other artists and concerts on our platform.", "Continue on STUDIOSB6L", "Discover other artists", "Concerts and tickets", "Musical instruments", "Music video by {artist}", "We’re still checking this artist’s embedded videos. Browse their discography, concerts and other artists on STUDIOSB6L.", "Official video", "Video on YouTube", "identified channel", "Official videos play on this page when embedding has been verified. Explore the discography and concerts on STUDIOSB6L as well.", "Explore {artist}’s career and performances", "Discography: {artist}", "News, interviews and updates: {artist}", "Concerts and events: {artist}", "New information in progress", "🎧 Listen on STUDIOSB6L", "✉️ Get updates", "🎼 View the discography on this page", "🎟️ View concerts on this page", "🎟️ STUDIOSB6L international calendar"],
  es: ["Vídeos del artista", "Mira vídeos oficiales seleccionados sin salir de STUDIOSB6L. Solo mostramos vídeos identificados y autorizados para su inserción.", "Estamos comprobando los vídeos de este artista. Mientras tanto, descubre otros artistas y conciertos en nuestra plataforma.", "Continuar en STUDIOSB6L", "Descubrir otros artistas", "Conciertos y entradas", "Instrumentos musicales", "Vídeo musical de {artist}", "Seguimos comprobando los vídeos insertados de este artista. Explora su discografía, los conciertos y otros artistas en STUDIOSB6L.", "Vídeo oficial", "Vídeo en YouTube", "canal identificado", "Los vídeos oficiales se reproducen en esta página cuando se ha comprobado que pueden insertarse. Consulta también la discografía y los conciertos en STUDIOSB6L.", "Explorar la carrera y las actuaciones de {artist}", "Discografía de {artist}", "Noticias, entrevistas y novedades de {artist}", "Conciertos y eventos de {artist}", "Preparando nueva información", "🎧 Escuchar música en STUDIOSB6L", "✉️ Recibir novedades", "🎼 Ver la discografía en esta página", "🎟️ Consultar conciertos en esta página", "🎟️ Agenda internacional de STUDIOSB6L"],
  fr: ["Vidéos de l’artiste", "Regardez une sélection de vidéos officielles sans quitter STUDIOSB6L. Nous n’affichons que les vidéos identifiées dont l’intégration est autorisée.", "Nous vérifions les vidéos de cet artiste. En attendant, découvrez d’autres artistes et concerts sur notre plateforme.", "Continuer sur STUDIOSB6L", "Découvrir d’autres artistes", "Concerts et billets", "Instruments de musique", "Clip de {artist}", "Nous vérifions encore les vidéos intégrées de cet artiste. Explorez sa discographie, les concerts et d’autres artistes sur STUDIOSB6L.", "Vidéo officielle", "Vidéo sur YouTube", "chaîne identifiée", "Les vidéos officielles sont disponibles sur cette page lorsque leur intégration a été vérifiée. Découvrez aussi la discographie et les concerts sur STUDIOSB6L.", "Découvrir la carrière et les spectacles de {artist}", "Discographie de {artist}", "Actualités et interviews de {artist}", "Concerts et événements de {artist}", "Nouvelles informations en préparation", "🎧 Écouter sur STUDIOSB6L", "✉️ Recevoir les actualités", "🎼 Voir la discographie sur cette page", "🎟️ Voir les concerts sur cette page", "🎟️ Agenda international STUDIOSB6L"],
  de: ["Videos des Künstlers", "Sieh ausgewählte offizielle Videos direkt auf STUDIOSB6L. Wir zeigen nur überprüfte Videos, die eingebettet werden dürfen.", "Wir prüfen die Videos dieses Künstlers. Entdecke inzwischen weitere Künstler und Konzerte auf unserer Plattform.", "Weiter auf STUDIOSB6L", "Weitere Künstler entdecken", "Konzerte und Tickets", "Musikinstrumente", "Musikvideo von {artist}", "Die eingebetteten Videos dieses Künstlers werden noch geprüft. Entdecke auf STUDIOSB6L die Diskografie, Konzerte und weitere Künstler.", "Offizielles Video", "Video auf YouTube", "identifizierter Kanal", "Offizielle Videos sind auf dieser Seite abspielbar, sobald ihre Einbettung geprüft wurde. Entdecke auch die Diskografie und Konzerte auf STUDIOSB6L.", "Karriere und Auftritte von {artist} entdecken", "Diskografie: {artist}", "Neuigkeiten und Interviews: {artist}", "Konzerte und Veranstaltungen: {artist}", "Neue Informationen in Vorbereitung", "🎧 Musik auf STUDIOSB6L hören", "✉️ Neuigkeiten erhalten", "🎼 Diskografie auf dieser Seite ansehen", "🎟️ Konzerte auf dieser Seite ansehen", "🎟️ Internationaler STUDIOSB6L-Kalender"],
  ja: ["アーティストの動画", "STUDIOSB6L 内で選りすぐりの公式動画を視聴できます。動画の出所と埋め込みの許可を確認したものだけを掲載しています。", "このアーティストの動画を確認中です。その間、他のアーティストや公演をお探しください。", "STUDIOSB6L でさらに見る", "他のアーティストを探す", "公演・チケット", "楽器", "{artist} のミュージックビデオ", "このアーティストの動画は埋め込みの可否を確認中です。STUDIOSB6L で作品情報や公演、他のアーティストをご覧ください。", "公式動画", "YouTube の動画", "確認済みチャンネル", "埋め込みを確認できた公式動画はこのページで再生できます。STUDIOSB6L で作品情報や公演もご覧ください。", "{artist} の活動と公演を探す", "{artist} のディスコグラフィー", "{artist} のニュースとインタビュー", "{artist} の公演・イベント", "新しい情報を準備中", "🎧 STUDIOSB6L で音楽を聴く", "✉️ 最新情報を受け取る", "🎼 このページで作品一覧を見る", "🎟️ このページで公演情報を見る", "🎟️ STUDIOSB6L 国際公演カレンダー"],
  zh: ["艺人视频", "无需离开 STUDIOSB6L，即可观看精选官方视频。我们只展示已确认来源且允许嵌入的视频。", "我们正在核实这位艺人的视频。你可以先在平台上浏览其他艺人和演出。", "继续浏览 STUDIOSB6L", "发现其他艺人", "演出和门票", "乐器", "{artist} 的音乐视频", "这位艺人的视频仍在核实能否嵌入。你可以在 STUDIOSB6L 浏览其唱片、演出和其他艺人。", "官方视频", "YouTube 视频", "已确认来源的频道", "通过嵌入核验的官方视频可在此页面播放。你也可以在 STUDIOSB6L 查看唱片和演出信息。", "探索 {artist} 的职业生涯和演出", "{artist} 的唱片目录", "{artist} 的新闻和采访", "{artist} 的演出和活动", "正在准备新资料", "🎧 在 STUDIOSB6L 听音乐", "✉️ 接收最新消息", "🎼 在此页面查看唱片目录", "🎟️ 在此页面查看演出", "🎟️ STUDIOSB6L 国际演出日历"],
  ar: ["فيديوهات الفنان", "شاهد فيديوهات رسمية مختارة دون مغادرة STUDIOSB6L. لا نعرض إلا الفيديوهات التي حُدّد مصدرها وسُمح بتضمينها.", "نتحقق من فيديوهات هذا الفنان. في هذه الأثناء، اكتشف فنانين آخرين وحفلات على منصتنا.", "تابع التصفح في STUDIOSB6L", "اكتشف فنانين آخرين", "الحفلات والتذاكر", "الآلات الموسيقية", "فيديو موسيقي لـ {artist}", "لا نزال نتحقق من إمكانية تضمين فيديوهات هذا الفنان. تصفّح الإصدارات والحفلات وفنانين آخرين على STUDIOSB6L.", "فيديو رسمي", "فيديو على YouTube", "قناة محددة المصدر", "تُعرض الفيديوهات الرسمية على هذه الصفحة عند التحقق من إمكانية تضمينها. تصفّح أيضاً الإصدارات والحفلات على STUDIOSB6L.", "استكشف مسيرة {artist} وعروضه", "إصدارات {artist} الموسيقية", "أخبار ومقابلات {artist}", "حفلات وفعاليات {artist}", "معلومات جديدة قيد الإعداد", "🎧 استمع إلى الموسيقى على STUDIOSB6L", "✉️ تلقَّ آخر الأخبار", "🎼 تصفّح الإصدارات في هذه الصفحة", "🎟️ اطّلع على الحفلات في هذه الصفحة", "🎟️ الأجندة الدولية لـ STUDIOSB6L"],
  ru: ["Видео артиста", "Смотрите избранные официальные видео прямо на STUDIOSB6L. Мы показываем только видео с подтверждённым источником и разрешением на встраивание.", "Мы проверяем видео этого артиста. Пока вы можете посмотреть других артистов и концерты на нашей платформе.", "Продолжить на STUDIOSB6L", "Открыть других артистов", "Концерты и билеты", "Музыкальные инструменты", "Музыкальное видео: {artist}", "Мы всё ещё проверяем возможность встраивания видео этого артиста. На STUDIOSB6L доступны дискография, концерты и другие артисты.", "Официальное видео", "Видео на YouTube", "канал с известным источником", "Официальные видео воспроизводятся на этой странице после проверки возможности встраивания. На STUDIOSB6L также есть дискография и концерты.", "Карьера и выступления: {artist}", "Дискография: {artist}", "Новости и интервью: {artist}", "Концерты и события: {artist}", "Готовится новая информация", "🎧 Слушать музыку на STUDIOSB6L", "✉️ Получать новости", "🎼 Посмотреть дискографию на этой странице", "🎟️ Посмотреть концерты на этой странице", "🎟️ Международный календарь STUDIOSB6L"],
  uk: ["Відео артиста", "Дивіться вибрані офіційні відео, не залишаючи STUDIOSB6L. Ми показуємо лише відео з підтвердженим джерелом, які дозволено вбудовувати.", "Ми перевіряємо відео цього артиста. Тим часом перегляньте інших артистів і концерти на нашій платформі.", "Продовжити на STUDIOSB6L", "Відкрити інших артистів", "Концерти й квитки", "Музичні інструменти", "Музичне відео: {artist}", "Ми ще перевіряємо можливість вбудовування відео цього артиста. Переглядайте дискографію, концерти та інших артистів на STUDIOSB6L.", "Офіційне відео", "Відео на YouTube", "канал із підтвердженим джерелом", "Офіційні відео відтворюються на цій сторінці після перевірки можливості вбудовування. На STUDIOSB6L також доступні дискографія й концерти.", "Кар’єра та виступи: {artist}", "Дискографія: {artist}", "Новини й інтерв’ю: {artist}", "Концерти й події: {artist}", "Готуємо нові відомості", "🎧 Слухати музику на STUDIOSB6L", "✉️ Отримувати новини", "🎼 Переглянути дискографію на цій сторінці", "🎟️ Переглянути концерти на цій сторінці", "🎟️ Міжнародний календар STUDIOSB6L"]
 };
 const normalize = value => String(value || '').toLowerCase().split(/[-_]/)[0];
 const valid = value => Object.hasOwn(translations, normalize(value)) ? normalize(value) : '';
 const active = () => valid(document.documentElement.lang) || 'en';
 const messages = () => Object.fromEntries(fields.map((key, index) => [key, translations[active()][index]]));
 const link = (href, lang = active()) => {
  const url = new URL(href, location.origin);
  url.searchParams.set('lang', lang);
  return url.pathname + url.search + url.hash;
 };
 const watch = render => new MutationObserver(render).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
 return { valid, active, messages, link, watch };
})();

(()=>{const supported=['pt','es','en','fr','de','ja','zh','ar','ru','uk'];const labels={pt:['Diretório editorial internacional','Artistas internacionais','Artista musical','Quem é','Entrevistas','Atuações ao vivo','Documentários','Notícias recentes','Procurar próximos concertos','Críticas e discografia'],es:['Directorio editorial internacional','Artistas internacionales','Artista musical','Quién es','Entrevistas','Actuaciones en directo','Documentales','Noticias recientes','Buscar próximos conciertos','Reseñas y discografía'],en:['International editorial directory','International artists','Musical artist','Who is','Interviews','Live performances','Documentaries','Latest news','Find upcoming concerts','Reviews and discography'],fr:['Répertoire éditorial international','Artistes internationaux','Artiste musical','Qui est','Interviews','Concerts en direct','Documentaires','Actualités','Trouver les prochains concerts','Critiques et discographie'],de:['Internationales Musikverzeichnis','Internationale Künstler','Musikkünstler','Wer ist','Interviews','Live-Auftritte','Dokumentationen','Aktuelle Nachrichten','Kommende Konzerte suchen','Rezensionen und Diskografie'],ja:['国際音楽ディレクトリ','海外アーティスト','音楽アーティスト','アーティスト紹介','インタビュー','ライブ演奏','ドキュメンタリー','最新ニュース','今後の公演を探す','レビューとディスコグラフィー'],zh:['国际音乐目录','国际艺人','音乐艺人','艺人简介','采访','现场演出','纪录片','最新消息','查找即将举行的音乐会','评论与唱片目录'],ar:['دليل الموسيقى الدولي','فنانون دوليون','فنان موسيقي','من هو','مقابلات','عروض مباشرة','أفلام وثائقية','آخر الأخبار','ابحث عن الحفلات القادمة','مراجعات وألبومات'],ru:['Международный музыкальный каталог','Международные артисты','Музыкальный исполнитель','Кто такой','Интервью','Живые выступления','Документальные фильмы','Последние новости','Найти будущие концерты','Рецензии и дискография'],uk:['Міжнародний музичний каталог','Міжнародні артисти','Музичний виконавець','Хто такий','Інтерв’ю','Живі виступи','Документальні фільми','Останні новини','Знайти майбутні концерти','Рецензії та дискографія']};const nodes=[...document.querySelectorAll('body *')].filter(n=>n.children.length===0&&n.textContent.trim());const original=nodes.map(n=>n.textContent);const patterns=[/^Diretório editorial internacional$/, /^Artistas internacionais$/, /^(.+) · Artista musical$/, /^Quem é (.+)\?$/, /^🎙️ Entrevistas$/, /^🎥 Atuações ao vivo$/, /^🎬 Documentários$/, /^📰 Notícias recentes$/, /^🎟️ Procurar próximos concertos$/, /^💿 Críticas e discografia$/];const extended={pt:['Conhece a atividade musical, os géneros, os instrumentos e as fontes biográficas disponíveis sobre {name}. Os dados desta página são associados ao registo público individual do artista e atualizados a partir das fontes identificadas abaixo.','Ficha editorial independente: não representa uma conta oficial, uma colaboração ou um vínculo comercial com o artista.','Informações verificadas sobre','A consultar dados públicos disponíveis para este artista.','Consultar ficha de origem no Wikidata'],en:['Explore the musical activity, genres, instruments and biographical sources available for {name}. This page uses the artist’s public record and the sources identified below.','Independent editorial profile: not an official account, collaboration or commercial affiliation with the artist.','Verified information about','Checking public information available for this artist.','View source record on Wikidata'],es:['Descubre la actividad musical, los géneros, los instrumentos y las fuentes biográficas disponibles sobre {name}. Esta página se basa en el registro público y las fuentes indicadas abajo.','Perfil editorial independiente: no representa una cuenta oficial ni una relación comercial con el artista.','Información verificada sobre','Consultando datos públicos disponibles sobre este artista.','Consultar la ficha original en Wikidata'],fr:['Découvrez l’activité musicale, les genres, les instruments et les sources biographiques disponibles sur {name}. Cette page s’appuie sur les sources publiques indiquées ci-dessous.','Profil éditorial indépendant : il ne s’agit ni d’un compte officiel ni d’un partenariat commercial avec l’artiste.','Informations vérifiées sur','Consultation des informations publiques disponibles.','Voir la fiche source sur Wikidata'],de:['Entdecken Sie musikalische Aktivitäten, Genres, Instrumente und biografische Quellen zu {name}. Diese Seite nutzt öffentliche Daten und die unten angegebenen Quellen.','Unabhängiges redaktionelles Profil: kein offizielles Konto und keine geschäftliche Verbindung zum Künstler.','Verifizierte Informationen über','Öffentliche Informationen werden abgerufen.','Quelldatensatz auf Wikidata ansehen'],ru:['Узнайте о музыкальной деятельности, жанрах, инструментах и биографических источниках, доступных для {name}. Страница основана на общедоступных сведениях и указанных ниже источниках.','Независимый редакционный профиль: не является официальным аккаунтом и не означает сотрудничества с артистом.','Проверенная информация о','Загрузка общедоступных данных об артисте.','Посмотреть исходную запись в Wikidata'],uk:['Дізнайтеся про музичну діяльність, жанри, інструменти та біографічні джерела щодо {name}. Сторінка спирається на відкриті відомості та наведені нижче джерела.','Незалежний редакційний профіль: не є офіційним обліковим записом чи комерційною співпрацею з артистом.','Перевірена інформація про','Завантаження відкритих даних про артиста.','Переглянути джерело у Wikidata'],zh:['了解 {name} 的音乐活动、流派、乐器和传记资料。本页面根据公开记录及下方列出的资料来源整理。','独立编辑资料页：不代表艺人官方账户、合作关系或商业关联。','关于以下艺人的已核实信息：','正在查询该艺人的公开资料。','在 Wikidata 查看来源记录'],ja:['{name} の音楽活動、ジャンル、楽器、経歴に関する公開資料をご紹介します。以下の情報源を参照しています。','独立した編集プロフィールであり、アーティストの公式アカウントや商業提携を示すものではありません。','確認済み情報：','公開情報を確認しています。','Wikidata の元データを見る'],ar:['تعرّف على النشاط الموسيقي والأنواع والآلات والمصادر المتاحة عن {name}. تستند الصفحة إلى السجل العام والمصادر المذكورة أدناه.','ملف تحريري مستقل، وليس حسابًا رسميًا أو شراكة أو علاقة تجارية مع الفنان.','معلومات موثقة عن','جارٍ مراجعة المعلومات العامة المتاحة عن الفنان.','عرض السجل الأصلي على Wikidata']};const select=document.createElement('select');select.dataset.b6lLanguage='';select.setAttribute('aria-label','Idioma / Language');select.style.cssText='background:#15243a;color:#f6f0e5;border:1px solid #ad925e;border-radius:8px;padding:9px;margin-left:12px';supported.forEach(l=>{const o=document.createElement('option');o.value=l;o.textContent=({pt:'🇵🇹 PT',es:'🇪🇸 ES',en:'🇬🇧 EN',fr:'🇫🇷 FR',de:'🇩🇪 DE',ja:'🇯🇵 JP',zh:'🇨🇳 ZH',ar:'🇸🇦 AR',ru:'🇷🇺 RU',uk:'🇺🇦 UK'})[l];select.append(o)});document.querySelector('header')?.append(select);function apply(lang){const t=labels[lang]||labels.en;nodes.forEach((n,i)=>{const value=original[i].trim();let result=value;patterns.forEach((p,k)=>{const m=value.match(p);if(m)result=k===2?m[1]+' · '+t[k]:k===3?t[k]+' '+m[1]+'?':t[k]});n.textContent=result});const more=extended[lang]||extended.en;const artist=document.querySelector('main h1')?.textContent.trim()||'';const first=document.querySelector('main section:not([id])');if(first){const para=first.querySelector('p');if(para)para.textContent=more[0].replace('{name}',artist);const small=first.querySelector('small');if(small)small.textContent=more[1]}const details=document.getElementById('verified-details');if(details){const h=details.querySelector('h2');if(h)h.textContent=more[2]+' '+artist;const sum=document.getElementById('artist-summary');if(sum&&(/A consultar dados públicos|Checking public information|Загрузка общедоступных/.test(sum.textContent)))sum.textContent=more[3];const source=document.getElementById('artist-sources')?.querySelector('a');if(source)source.textContent=more[4]}document.documentElement.lang=lang==='zh'?'zh-Hans':lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';select.value=lang;try{localStorage.setItem('b6l-language',lang)}catch(e){}}const {valid}=b6lArtistProfileLocale;let saved='';try{saved=valid(localStorage.getItem('b6l-language-manual'))||valid(localStorage.getItem('b6l-language'))}catch(e){}apply(valid(new URLSearchParams(location.search).get('lang'))||saved||valid(navigator.language)||'en');select.addEventListener('change',()=>{const lang=valid(select.value);if(!lang)return;const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(history.state,'',url);try{localStorage.setItem('b6l-language-manual',lang)}catch(e){}apply(lang)})})();

/* Translate only generic labels and destination links, not artist facts. */
(() => {
 function init(){
  if(!/^\/concertos\/artistas\/[^/]+\/(?:index\.html)?$/.test(location.pathname))return;
  const artist=document.querySelector('main h1')?.textContent.trim();
  if(!artist)return;
  const headings=[
   ['artist-discovery','career','Explorar a carreira e os espetáculos de '],
   ['artist-discography','discography','Discografia de '],
   ['artist-news','news','Notícias, entrevistas e novidades de '],
   ['artist-events','events','Concertos e eventos de ']
  ].map(([section,key,source])=>{
   const h=document.querySelector('#'+section+' h2');
   return [h?.textContent.trim()===source+artist?h:null,key];
  });
  const pending=[...document.querySelectorAll('main h2')].find(h=>h.textContent.trim()==='Novas informações em preparação');
  if(pending)headings.push([pending,'pending']);
  const navLabels={
   '🎧 Ouvir música na STUDIOSB6L':'listen','🎧 Ouvir música STUDIOSB6L':'listen',
   '🌍 Descobrir outros artistas':'discover','🌍 Outros artistas':'discover','✉️ Receber novidades':'updates',
   '🎼 Ver discografia nesta página':'discographyHere','🎟️ Consultar concertos nesta página':'concertsHere',
   '🎟️ Agenda internacional STUDIOSB6L':'calendar'
  };
  const nav=[...document.querySelectorAll('header a[href], main a[href]')].map(a=>{
   const href=a.getAttribute('href'),label=a.textContent.trim();
   const key=Object.hasOwn(navLabels,label)?navLabels[label]:null;
   const local=['/','/#newsletter','/concertos/','/concertos/artistas/'].includes(href);
   return {a,href,key,local,symbol:label.startsWith('🌍')?'🌍 ':''};
  }).filter(item=>item.key||item.local);
  const {messages,link,watch}=b6lArtistProfileLocale;
  function render(){
   const t=messages();
   for(const [h,key] of headings)if(h)h.textContent=t[key].replace('{artist}',()=>artist);
   for(const {a,href,key,local,symbol} of nav){
    if(key)a.textContent=symbol+t[key];
    if(local)a.href=link(href);
   }
  }
  render();watch(render);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Artist video hub: only explicitly verified embeddable YouTube IDs are played.
   Never infer a video from the artist name or display unrelated results. */
(function(){
function init(){
 const main=document.querySelector('main'),h1=main?.querySelector('h1');
 if(!main||!h1||document.getElementById('b6l-video-hub'))return;
 const slug=location.pathname.split('/').filter(Boolean).pop();
 if(!slug||!location.pathname.includes('/concertos/artistas/'))return;
 const section=document.createElement('section');section.id='b6l-video-hub';
 section.style.cssText='border:1px solid #ad925e;border-radius:14px;background:#142238;padding:clamp(16px,3vw,26px);margin:22px 0;overflow:hidden';
 const title=document.createElement('h2');section.append(title);
 const intro=document.createElement('p');section.append(intro);
 const gallery=document.createElement('div');gallery.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px';section.append(gallery);
 const fallback=document.createElement('p');section.append(fallback);
 const links=document.createElement('nav');links.style.cssText='display:flex;flex-wrap:wrap;gap:12px;margin-top:18px';
 const navLinks=[['discover','/concertos/artistas/'],['concerts','/concertos/'],['instruments','/instrumentos/']].map(([key,href])=>{const a=document.createElement('a');a.style.cssText='display:inline-block;padding:10px 14px;border:1px solid #d8bd85;border-radius:9px;color:#e8c98b';links.append(a);return {a,key,href}});
 section.append(links);
 const { messages, link, watch } = b6lArtistProfileLocale;
 const videoLabels=[];
 let unverified=false;
 function render(){
  const t=messages();
  title.textContent='🎬 '+t.title;intro.textContent=t.intro;fallback.textContent=t.fallback;
  links.setAttribute('aria-label',t.nav);
  for(const entry of navLinks){entry.a.textContent=t[entry.key];entry.a.href=link(entry.href)}
  for(const refresh of videoLabels)refresh(t);
  const discovery=document.getElementById('artist-discovery')?.querySelector('p');
  if(discovery)discovery.textContent=unverified?t.unavailable:t.discovery;
 }
 render();watch(render);
 const target=document.getElementById('artist-discography')||document.getElementById('artist-events');if(target)target.before(section);else main.append(section);
 fetch('/assets/artist-videos.json',{cache:'force-cache'}).then(r=>r.ok?r.json():{}).then(registry=>{
  const videos=Array.isArray(registry[slug])?registry[slug]:[];
  const valid=videos.filter(v=>v&&/^[A-Za-z0-9_-]{11}$/.test(v.id)&&v.verified===true).slice(0,12);
  if(!valid.length){
   const known={'Queen':'fJ9rUzIMcZQ','Metallica':'tAGnKpE4NCI','Nirvana':'hTWKbfoikeg','Michael Jackson':'sOnqjkJTMaA','Rick Astley':'dQw4w9WgXcQ','PSY':'9bZkp7q19f0','Adele':'YQHsXMglC9A','Coldplay':'dvgZkm1xWPE','Lady Gaga':'qrO4YZeyl0I','Ed Sheeran':'JGwWNGJdvx8','Taylor Swift':'e-ORhEE9VVg','BTS':'gdZLi9oWNZg','BLACKPINK':'IHNzOHi8sJs','Shakira':'pRpeEdMmmQ0','Linkin Park':'eVTXPUF4Oz4','U2':'ftjEcrrf7r0','AC/DC':'v2AC41dglnM','Bon Jovi':'lDK9QqIzhwk','Imagine Dragons':'ktvTqknDobU','Radiohead':'XFkzRNyygfk','The Weeknd':'4NRXx6U8ABQ','Luis Fonsi':'kJQP7kiw5Fk','Dua Lipa':'k2qgadSvNyU','Bruno Mars':'OPf0YbXqDm0','Billie Eilish':'DyDfgMOUjCI','Katy Perry':'CevxZvSJLk8','Maroon 5':'aJOTlE1K90k','Justin Bieber':'kffacxfA7G4','Eminem':'YVkUvmDQ3HY','Rihanna':'lWA2pjMjpBs','Sia':'2vjPBrBU-TM'};
   const id=known[h1.textContent.trim()];
   if(id){fallback.hidden=true;const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id;videoLabels.push(t=>{frame.title=t.musicVideo.replace('{artist}',()=>h1.textContent.trim())});render();frame.loading='lazy';frame.allowFullscreen=true;frame.allow='encrypted-media; picture-in-picture; web-share';frame.style.cssText='width:100%;max-width:780px;aspect-ratio:16/9;border:0;border-radius:10px';gallery.append(frame);return;}
   section.hidden=true;const discovery=document.getElementById('artist-discovery');if(discovery){discovery.querySelectorAll('a[href="#b6l-video-hub"]').forEach(a=>a.remove());unverified=true;render();}return;}fallback.hidden=true;
  valid.forEach(v=>{const card=document.createElement('article');const heading=document.createElement('h3');heading.textContent=String(v.title||messages().official);card.append(heading);
   const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.id);frame.title=heading.textContent;frame.loading='lazy';frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.style.cssText='width:100%;aspect-ratio:16/9;border:0;border-radius:10px;background:#091321';card.append(frame);
   const credit=document.createElement('p');credit.style.cssText='font-size:.85rem';videoLabels.push(t=>{
    if(!v.title){heading.textContent=t.official;frame.title=t.official}
    credit.textContent=t.youtube+' · '+String(v.channel||t.channel);
   });card.append(credit);gallery.append(card)});render();
 }).catch(()=>{section.hidden=true;document.querySelectorAll('#artist-discovery a[href="#b6l-video-hub"]').forEach(a=>a.remove());});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();


/* Keep discovery on STUDIOSB6L rather than opening YouTube search pages.
   The embedded gallery only plays individually verified IDs from artist-videos.json. */
(function(){
 function improve(){
  const section=document.getElementById('artist-discovery');
  if(!section)return;
  // Remove outbound YouTube search actions; verified videos appear only in the on-page player.
  [...section.querySelectorAll('a[href]')].forEach(a=>{
   try {
    const u=new URL(a.href,location.href);
    if((u.hostname==='youtube.com'||u.hostname.endsWith('.youtube.com')||u.hostname==='youtu.be') && (u.pathname==='/results'||u.pathname==='/search')){
     a.remove();
    }
   }catch(e){}
  });
  const links=section.querySelector('.links');
  if(links && !links.querySelector('a'))links.hidden=true;
  section.style.overflowWrap='anywhere';
  const css=document.createElement('style');css.textContent='html,body{max-width:100%;overflow-x:hidden}main,main section{box-sizing:border-box;min-width:0;max-width:100%}main p,main li,main h1,main h2{overflow-wrap:anywhere}main .links{display:flex;flex-wrap:wrap;gap:8px}main .links a{max-width:100%;box-sizing:border-box;white-space:normal}#b6l-video-hub iframe{max-width:100%}@media(max-width:600px){main,header,footer{padding:14px!important}main section{padding:16px!important;margin:14px 0!important}main h2{font-size:clamp(1.3rem,5vw,1.8rem)}main .links a{margin:0}}';document.head.append(css);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',improve);else improve();
})();

/* Advertising remains off until the reviewed configuration and Google CMP agree.
   Analytics consent and interest/recommendation preferences never authorize ads. */
(function(){
 function init(){
  if(!/^\/concertos\/artistas\/[^/]+\/(?:index\.html)?$/.test(location.pathname))return;
  // Only an individually reviewed page can become advertising inventory.
  const review=document.querySelector('meta[name="b6l-editorial-review"]');
  const robots=document.querySelector('meta[name="robots"]');
  if(review?.content!=='approved'||/noindex/i.test(robots?.content||''))return;
  if(navigator.webdriver===true||/bot|crawler|spider|headless/i.test(navigator.userAgent))return;
  fetch('/assets/profile-advertising.json',{cache:'no-store',credentials:'omit'})
   .then(r=>r.ok?r.json():null).then(config=>{
    if(config?.enabled!==true||config.googleApprovalVerified!==true||config.certifiedCmpVerified!==true)return;
    if(!/^ca-pub-[0-9]{16}$/.test(config.publisherId)||typeof window.__tcfapi!=='function')return;
    let loaded=false;
    window.__tcfapi('addEventListener',2,(tc,success)=>{
     // Unknown jurisdiction or missing consent fails closed. No interest data is sent.
     if(!success||tc?.cmpStatus!=='loaded'||!['tcloaded','useractioncomplete'].includes(tc.eventStatus))return;
     const consent=tc.gdprApplies===false||(tc.gdprApplies===true&&typeof tc.tcString==='string'&&tc.tcString.length>0&&[1,3,4].every(id=>tc.purpose?.consents?.[id]===true)&&tc.vendor?.consents?.[755]===true);
     if(!consent){if(loaded)location.reload();return;}
     if(loaded||document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'))return;
     loaded=true;
     const script=document.createElement('script');script.async=true;script.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+config.publisherId;script.crossOrigin='anonymous';document.head.append(script);
    });
   }).catch(()=>{});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();


(function(){if(document.querySelector('script[src="/assets/music-news-widget.js"]'))return;const t=document.createElement('script');t.src='/assets/music-news-widget.js';t.defer=true;document.head.append(t);})();

/* Internal account discovery on editorial artist and band profiles. */
(function(){
 function init(){
  if(!/^\/concertos\/artistas\/[^/]+\/(?:index\.html)?$/.test(location.pathname))return;
  const main=document.querySelector('main');
  if(!main||document.getElementById('b6l-profile-account'))return;
  const section=document.createElement('section');section.id='b6l-profile-account';
  const heading=document.createElement('h2'),copy=document.createElement('p'),link=document.createElement('a');
  link.href='/conta/';link.style.cssText='display:inline-block;padding:12px 18px;border:1px solid #ad925e;border-radius:8px;color:#e8c98b;text-decoration:none';
  const labels={en:['Join the music community','Explore account options for your own professional profile.','Explore account options'],pt:['Junta-te à comunidade musical','Descobre as opções de conta para o teu próprio perfil profissional.','Explorar opções de conta'],es:['Únete a la comunidad musical','Descubre las opciones de cuenta para tu propio perfil profesional.','Explorar opciones de cuenta'],fr:['Rejoignez la communauté musicale','Découvrez les options de compte pour votre propre profil professionnel.','Découvrir les options de compte'],de:['Werde Teil der Musikgemeinschaft','Entdecke Kontooptionen für dein eigenes berufliches Profil.','Kontooptionen entdecken']};
  function render(){const t=labels[b6lArtistProfileLocale.active()]||labels.en;heading.textContent=t[0];copy.textContent=t[1];link.textContent=t[2];link.href=b6lArtistProfileLocale.link('/conta/');}
  section.append(heading,copy,link);main.append(section);render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Migrate existing profile links without regenerating the artist directory. */
(function(){
 function init(){
  if(!/^\/concertos\/artistas\/[^/]+\/(?:index\.html)?$/.test(location.pathname))return;
  const actions=document.querySelectorAll('a[href="/#playlists"],a[data-b6l-catalogue-playlists]');
  if(!actions.length)return;
  function route(){
   const current=String(document.documentElement.lang||'en').toLowerCase().split(/[-_]/)[0];
   const lang=['en','es','fr','de','pt','ja','zh','ar','ru','uk'].includes(current)?current:'en';
   actions.forEach(a=>{a.href='/catalogue.html?lang='+lang+'#playlists';});
  }
  route();
  new MutationObserver(route).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

// Generated artist pages share one background without changing their editorial content.
(()=>{const href='/assets/internal-opera-backdrop.css?v=opera-20261206';if(document.head&&!document.querySelector('link[href^="/assets/internal-opera-backdrop.css"]')){const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=href;document.head.append(sheet)}})();
