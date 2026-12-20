(() => {
  'use strict';
  const extra = ['es', 'fr', 'de', 'ja', 'zh', 'ar', 'ru', 'uk'];
  const copy = {
    "This page shows a guided tour of the studio.": ["Esta página muestra una visita guiada al estudio.", "Cette page propose une visite guidée du studio.", "Diese Seite bietet einen geführten Studiorundgang.", "このページではスタジオのガイドツアーをご覧いただけます。", "此页提供录音室导览。", "تعرض هذه الصفحة جولة إرشادية في الاستوديو.", "На этой странице представлена экскурсия по студии.", "Ця сторінка містить екскурсію студією."],
    "Studio recording and export are reserved for active PRO BUSINESS accounts.": ["La grabación y la exportación en el estudio están reservadas a cuentas PRO BUSINESS activas.", "L’enregistrement et l’export sont réservés aux comptes PRO BUSINESS actifs.", "Aufnahme und Export sind aktiven PRO-BUSINESS-Konten vorbehalten.", "スタジオでの録音と書き出しには有効なPRO BUSINESSアカウントが必要です。", "录音室录制和导出仅对有效的PRO BUSINESS账户开放。", "التسجيل والتصدير في الاستوديو متاحان لحسابات PRO BUSINESS النشطة.", "Запись и экспорт доступны активным аккаунтам PRO BUSINESS.", "Запис та експорт доступні активним обліковим записам PRO BUSINESS."],
    "Free VISITOR registration is separate.": ["El registro VISITOR es gratuito e independiente.", "L’inscription VISITOR est gratuite et distincte.", "Die VISITOR-Registrierung ist kostenlos und unabhängig davon.", "VISITOR登録は無料で、別の手続きです。", "VISITOR注册免费且独立。", "التسجيل في VISITOR مجاني ومنفصل.", "Регистрация VISITOR бесплатна и оформляется отдельно.", "Реєстрація VISITOR безплатна й оформлюється окремо."],

    "Navigation": ["Navegación", "Navigation", "Navigation", "ナビゲーション", "导航", "التنقل", "Навигация", "Навігація"],
    "Home": ["Inicio", "Accueil", "Startseite", "ホーム", "首页", "الرئيسية", "Главная", "Головна"],
    "Raio-X catalogue": ["Catálogo Raio-X", "Catalogue Raio-X", "Raio-X-Katalog", "Raio-X カタログ", "Raio-X 目录", "دليل Raio-X", "Каталог Raio-X", "Каталог Raio-X"],
    "STUDIOSB6L - RAIO-X | My music": ["STUDIOSB6L - RAIO-X | Mi música", "STUDIOSB6L - RAIO-X | Ma musique", "STUDIOSB6L - RAIO-X | Meine Musik", "STUDIOSB6L - RAIO-X | マイミュージック", "STUDIOSB6L - RAIO-X | 我的音乐", "STUDIOSB6L - RAIO-X | موسيقاي", "STUDIOSB6L - RAIO-X | Моя музыка", "STUDIOSB6L - RAIO-X | Моя музика"],
    "Open personal Raio-X": ["Abrir Raio-X personal", "Ouvrir Raio-X personnel", "Persönliches Raio-X öffnen", "個人用 Raio-X を開く", "打开个人 Raio-X", "فتح Raio-X الشخصي", "Открыть личный Raio-X", "Відкрити особистий Raio-X"],
    "Upload and analyze my music": ["Subir y analizar mi música", "Importer et analyser ma musique", "Meine Musik hochladen und analysieren", "自分の音楽をアップロードして分析", "上传并分析我的音乐", "رفع موسيقاي وتحليلها", "Загрузить и проанализировать мою музыку", "Завантажити й проаналізувати мою музику"],
    "Raio-X controls": ["Controles de Raio-X", "Commandes de Raio-X", "Raio-X-Bedienelemente", "Raio-X の操作", "Raio-X 控件", "عناصر تحكم Raio-X", "Управление Raio-X", "Керування Raio-X"],
    "Choose an MP3 file": ["Elige un archivo MP3", "Choisir un fichier MP3", "MP3-Datei auswählen", "MP3 ファイルを選択", "选择 MP3 文件", "اختر ملف MP3", "Выберите файл MP3", "Виберіть файл MP3"],
    "Track details": ["Detalles de la pista", "Détails du morceau", "Titeldetails", "曲の詳細", "曲目详情", "تفاصيل المقطع", "Сведения о треке", "Відомості про трек"],
    "Music genre": ["Género musical", "Genre musical", "Musikgenre", "音楽ジャンル", "音乐类型", "النوع الموسيقي", "Музыкальный жанр", "Музичний жанр"],
    "Choose a genre": ["Elige un género", "Choisir un genre", "Genre auswählen", "ジャンルを選択", "选择类型", "اختر النوع الموسيقي", "Выберите жанр", "Виберіть жанр"],
    "Download full analysis video": ["Descargar el vídeo del análisis completo", "Télécharger la vidéo d’analyse complète", "Vollständiges Analysevideo herunterladen", "分析動画をダウンロード", "下载完整分析视频", "تنزيل فيديو التحليل الكامل", "Скачать полное видео анализа", "Завантажити повне відео аналізу"],
    "Choose a plan to analyze your MP3": ["Elige un plan para analizar tu MP3", "Choisir une formule pour analyser ton MP3", "Tarif zur MP3-Analyse auswählen", "MP3 を分析するプランを選択", "选择分析 MP3 的方案", "اختر خطة لتحليل ملف MP3", "Выберите тариф для анализа MP3", "Виберіть тариф для аналізу MP3"],
    "To analyze your file and export the video, you need a compatible subscription. Private analysis is not active on this page yet.": ["Para analizar tu archivo y exportar el vídeo necesitas una suscripción compatible. El análisis privado aún no está activo en esta página.", "Pour analyser ton fichier et exporter la vidéo, un abonnement compatible est nécessaire. L’analyse privée n’est pas encore active sur cette page.", "Für Dateianalyse und Videoexport brauchst du ein passendes Abo. Die private Analyse ist auf dieser Seite noch nicht aktiv.", "ファイル分析と動画の書き出しには対応するプランが必要です。このページではプライベート分析はまだ利用できません。", "分析文件和导出视频需要兼容的订阅方案。此页面尚未启用私有分析。", "تحتاج إلى اشتراك متوافق لتحليل الملف وتصدير الفيديو. التحليل الخاص غير مفعّل على هذه الصفحة بعد.", "Для анализа файла и экспорта видео нужна подходящая подписка. Закрытый анализ на этой странице ещё недоступен.", "Для аналізу файлу й експорту відео потрібна сумісна підписка. Приватний аналіз на цій сторінці ще недоступний."],
    "See membership plans": ["Ver planes de suscripción", "Voir les abonnements", "Abos ansehen", "サブスクリプションプランを見る", "查看订阅方案", "عرض خطط الاشتراك", "Посмотреть тарифы", "Переглянути тарифи"],
    "Back to the graphs": ["Volver a los gráficos", "Revenir aux graphiques", "Zurück zu den Diagrammen", "グラフに戻る", "返回图表", "العودة إلى الرسوم البيانية", "Вернуться к графикам", "Повернутися до графіків"],
    "Open recording studio": ["Abrir el estudio de grabación", "Ouvrir le studio d’enregistrement", "Aufnahmestudio öffnen", "録音スタジオを開く", "打开录音室", "فتح استوديو التسجيل", "Открыть студию звукозаписи", "Відкрити студію звукозапису"],
    "Records · Recording Studio": ["Sello discográfico · Estudio de grabación", "Label · Studio d’enregistrement", "Label · Aufnahmestudio", "レーベル · 録音スタジオ", "唱片厂牌 · 录音室", "شركة الإنتاج · استوديو التسجيل", "Лейбл · Студия звукозаписи", "Лейбл · Студія звукозапису"],
    "Control room": ["Sala de control", "Régie", "Regieraum", "コントロールルーム", "控制室", "غرفة التحكم", "Аппаратная", "Апаратна"],
    "Vocals, instruments and video · No signal": ["Voces, instrumentos y vídeo · Sin señal", "Voix, instruments et vidéo · Aucun signal", "Gesang, Instrumente und Video · Kein Signal", "ボーカル、楽器、映像 · 信号なし", "人声、乐器和视频 · 无信号", "الأصوات والآلات والفيديو · لا توجد إشارة", "Вокал, инструменты и видео · Нет сигнала", "Вокал, інструменти й відео · Немає сигналу"],
    "Create an account": ["Crear una cuenta", "Créer un compte", "Konto erstellen", "アカウントを作成", "创建账户", "إنشاء حساب", "Создать аккаунт", "Створити обліковий запис"],
    "View plans": ["Ver planes", "Voir les formules", "Tarife ansehen", "プランを見る", "查看方案", "عرض الخطط", "Посмотреть тарифы", "Переглянути тарифи"],
    "Equipment and connections": ["Equipos y conexiones", "Matériel et connexions", "Geräte und Anschlüsse", "機材と接続", "设备和连接", "المعدات والتوصيلات", "Оборудование и подключения", "Обладнання та підключення"],
    "Recording and export: PRO Business.": ["Grabación y exportación: PRO Business.", "Enregistrement et export : PRO Business.", "Aufnahme und Export: PRO Business.", "録音と書き出し：PRO Business。", "录音和导出：PRO Business。", "التسجيل والتصدير: PRO Business.", "Запись и экспорт: PRO Business.", "Запис і експорт: PRO Business."],
    "Explore the console and enlarge any graph.": ["Explora la consola y amplía cualquier gráfico.", "Explore la console et agrandis les graphiques.", "Erkunde das Pult und vergrößere jedes Diagramm.", "コンソールを操作してグラフを拡大できます。", "浏览控制台并放大任意图表。", "استكشف وحدة التحكم وكبّر أي رسم بياني.", "Изучите пульт и увеличьте любой график.", "Огляньте пульт і збільште будь-який графік."],
    "Label catalogue": ["Catálogo del sello", "Catalogue du label", "Label-Katalog", "レーベルカタログ", "厂牌目录", "دليل أعمال الشركة", "Каталог лейбла", "Каталог лейблу"],
    "View the recording studio": ["Ver el estudio de grabación", "Voir le studio d’enregistrement", "Aufnahmestudio ansehen", "録音スタジオを見る", "查看录音室", "عرض استوديو التسجيل", "Посмотреть студию звукозаписи", "Переглянути студію звукозапису"],
    "Explore the music catalogue": ["Explorar el catálogo musical", "Explorer le catalogue musical", "Musikkatalog entdecken", "音楽カタログを見る", "浏览音乐目录", "استكشف دليل الموسيقى", "Открыть музыкальный каталог", "Відкрити музичний каталог"],
    "Listen in Raio-X": ["Escuchar en Raio-X", "Écouter dans Raio-X", "In Raio-X anhören", "Raio-X で聴く", "在 Raio-X 中收听", "الاستماع في Raio-X", "Слушать в Raio-X", "Слухати в Raio-X"],
    "How to capture better sound": ["Cómo grabar un sonido más limpio", "Comment obtenir un meilleur son", "So nimmst du besseren Ton auf", "より良い音で録音するには", "如何获得更好的录音", "كيفية تسجيل صوت أفضل", "Как улучшить качество записи", "Як поліпшити якість запису"],
    "Language": ["Idioma", "Langue", "Sprache", "言語", "语言", "اللغة", "Язык", "Мова"],
    "Sign in / Register": ["Entrar / Registrarse", "Connexion / Inscription", "Anmelden / Registrieren", "ログイン / 登録", "登录 / 注册", "تسجيل الدخول / التسجيل", "Вход / Регистрация", "Вхід / Реєстрація"],
    "Find / Offer": ["Buscar / Ofrecer", "Trouver / Proposer", "Suchen / Anbieten", "探す / 募集する", "寻找 / 发布", "البحث / العرض", "Найти / Предложить", "Знайти / Запропонувати"],
    "Education": ["Formación", "Formation", "Bildung", "教育", "教育", "التعليم", "Образование", "Освіта"],
    "Artists": ["Artistas", "Artistes", "Künstler", "アーティスト", "艺术家", "الفنانون", "Артисты", "Артисти"],
    "Collaborations": ["Colaboraciones", "Collaborations", "Kollaborationen", "コラボレーション", "合作", "التعاون", "Сотрудничество", "Співпраця"],
    "Opportunity network": ["Red de oportunidades", "Réseau d’opportunités", "Chancennetzwerk", "機会を探すネットワーク", "机会网络", "شبكة الفرص", "Сеть возможностей", "Мережа можливостей"],
    "Platform sections": ["Secciones de la plataforma", "Rubriques de la plateforme", "Plattformbereiche", "プラットフォームの各セクション", "平台栏目", "أقسام المنصة", "Разделы платформы", "Розділи платформи"],
    "Studio desk": ["Mesa de estudio", "Console de studio", "Studiopult", "スタジオデスク", "录音工作台", "وحدة تحكم الاستوديو", "Студийный пульт", "Студійний пульт"],
    "No signal": ["Sin señal", "Aucun signal", "Kein Signal", "信号なし", "无信号", "لا توجد إشارة", "Нет сигнала", "Немає сигналу"],
    "1 · Waveform": ["1 · Forma de onda", "1 · Forme d’onde", "1 · Wellenform", "1 · 波形", "1 · 波形", "1 · شكل الموجة", "1 · Форма волны", "1 · Форма хвилі"],
    "2 · Listening guide": ["2 · Guía de escucha", "2 · Guide d’écoute", "2 · Hörleitfaden", "2 · リスニングガイド", "2 · 收听指南", "2 · دليل الاستماع", "2 · Руководство по прослушиванию", "2 · Посібник із прослуховування"],
    "3 · Sound level": ["3 · Nivel sonoro", "3 · Niveau sonore", "3 · Schallpegel", "3 · 音量レベル", "3 · 声级", "3 · مستوى الصوت", "3 · Уровень звука", "3 · Рівень звуку"],
    "4 · Frequency spectrum": ["4 · Espectro de frecuencias", "4 · Spectre de fréquences", "4 · Frequenzspektrum", "4 · 周波数スペクトル", "4 · 频谱", "4 · طيف الترددات", "4 · Спектр частот", "4 · Спектр частот"],
    "Advanced analysis": ["Análisis avanzado", "Analyse avancée", "Erweiterte Analyse", "詳細分析", "高级分析", "تحليل متقدم", "Расширенный анализ", "Розширений аналіз"],
    "5 · Spectrogram": ["5 · Espectrograma", "5 · Spectrogramme", "5 · Spektrogramm", "5 · スペクトログラム", "5 · 时频谱图", "5 · المخطط الطيفي", "5 · Спектрограмма", "5 · Спектрограма"],
    "6 · Track dynamics": ["6 · Dinámica de la pista", "6 · Dynamique du morceau", "6 · Titeldynamik", "6 · 曲のダイナミクス", "6 · 曲目动态", "6 · ديناميكيات المقطع", "6 · Динамика трека", "6 · Динаміка треку"],
    "7 · Stereo balance": ["7 · Balance estéreo", "7 · Balance stéréo", "7 · Stereobalance", "7 · ステレオバランス", "7 · 立体声平衡", "7 · توازن الاستريو", "7 · Стереобаланс", "7 · Стереобаланс"],
    "8 · Pulse and onsets": ["8 · Pulso y ataques", "8 · Pulsation et attaques", "8 · Puls und Tonanfänge", "8 · 拍と音の立ち上がり", "8 · 节拍和起音", "8 · النبض وبدايات الأصوات", "8 · Пульс и атаки", "8 · Пульс і атаки"],
    "Studio metering": ["Medición de estudio", "Mesures de studio", "Studiomessung", "スタジオ計測", "录音室测量", "قياسات الاستوديو", "Студийные измерения", "Студійні вимірювання"],
    "9 · True peak (dBTP)": ["9 · Pico verdadero (dBTP)", "9 · Crête vraie (dBTP)", "9 · True Peak (dBTP)", "9 · トゥルーピーク（dBTP）", "9 · 真实峰值（dBTP）", "9 · الذروة الحقيقية (dBTP)", "9 · Истинный пик (dBTP)", "9 · Істинний пік (dBTP)"],
    "10 · Loudness (LUFS)": ["10 · Sonoridad (LUFS)", "10 · Sonie (LUFS)", "10 · Lautheit (LUFS)", "10 · ラウドネス（LUFS）", "10 · 响度（LUFS）", "10 · الجهارة (LUFS)", "10 · Громкость (LUFS)", "10 · Гучність (LUFS)"],
    "11 · Stereo field": ["11 · Campo estéreo", "11 · Champ stéréo", "11 · Stereofeld", "11 · ステレオ音場", "11 · 立体声声场", "11 · مجال الاستريو", "11 · Стереополе", "11 · Стереополе"],
    "See an example with the graphs in motion": ["Ver un ejemplo con los gráficos en movimiento", "Voir un exemple avec les graphiques animés", "Beispiel mit animierten Diagrammen ansehen", "グラフの動作例を見る", "查看动态图表示例", "شاهد مثالاً للرسوم البيانية المتحركة", "Посмотреть пример с движущимися графиками", "Переглянути приклад із рухомими графіками"],
    "Label Studios B6L | Music for Film, Theatre and Stage": ["Label Studios B6L | Música para cine, teatro y escena", "Label Studios B6L | Musique pour le cinéma, le théâtre et la scène", "Label Studios B6L | Musik für Film, Theater und Bühne", "Label Studios B6L | 映画・演劇・舞台のための音楽", "Label Studios B6L | 影视、戏剧和舞台音乐", "Label Studios B6L | موسيقى للأفلام والمسرح والعروض", "Label Studios B6L | Музыка для кино, театра и сцены", "Label Studios B6L | Музика для кіно, театру й сцени"],
    "Original BANDA 6 LATINOS works for film, theatre and stage. Explore the STUDIOSB6L catalogue and look inside the recordings with Raio-X.": ["Obras originales de BANDA 6 LATINOS para cine, teatro y escena. Explora el catálogo de STUDIOSB6L y descubre las grabaciones por dentro con Raio-X.", "Œuvres originales de BANDA 6 LATINOS pour le cinéma, le théâtre et la scène. Explore le catalogue de STUDIOSB6L et découvre les enregistrements avec Raio-X.", "Originalwerke von BANDA 6 LATINOS für Film, Theater und Bühne. Entdecke den Katalog von STUDIOSB6L und untersuche die Aufnahmen mit Raio-X.", "BANDA 6 LATINOS による映画・演劇・舞台向けのオリジナル作品。STUDIOSB6L のカタログを巡り、Raio-X で録音の内側をのぞいてみましょう。", "BANDA 6 LATINOS 为影视、戏剧和舞台创作的原创作品。浏览 STUDIOSB6L 目录，用 Raio-X 深入了解录音。", "أعمال أصلية من BANDA 6 LATINOS للأفلام والمسرح والعروض. تصفّح دليل STUDIOSB6L واستكشف تفاصيل التسجيلات باستخدام Raio-X.", "Оригинальные произведения BANDA 6 LATINOS для кино, театра и сцены. Изучите каталог STUDIOSB6L и рассмотрите записи изнутри с Raio-X.", "Оригінальні твори BANDA 6 LATINOS для кіно, театру й сцени. Перегляньте каталог STUDIOSB6L та дослідіть записи за допомогою Raio-X."],
  };
  function normalize(value) {
    const base = String(value || '').toLowerCase().split(/[-_]/)[0];
    return ['en', 'pt', ...extra].includes(base) ? base : '';
  }
  function selected() {
    let saved = '';
    try { saved = localStorage.getItem('b6l-language-manual'); } catch {}
    return normalize(new URLSearchParams(location.search).get('lang')) || normalize(saved) || 'en';
  }
  function translate(value, lang, portuguese) {
    if (lang === 'pt') return portuguese?.get(value) ?? value;
    return Object.hasOwn(copy, value) ? copy[value][extra.indexOf(lang)] ?? value : value;
  }
  function localizeLinks(root, lang, selector) {
    for (const link of root.querySelectorAll(selector)) {
      const current = link.getAttribute('href');
      if (!current?.startsWith('/') || current.startsWith('//')) continue;
      const url = new URL(current, location.origin);
      url.searchParams.set('lang', lang);
      link.setAttribute('href', url.pathname + url.search + url.hash);
    }
  }
  window.b6lStudioLanguage = { normalize, selected, translate, localizeLinks };
})();
