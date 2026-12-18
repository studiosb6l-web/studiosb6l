(() => {
 'use strict';
 const keys=['title','intro','peak','peakHelp','peakLabel','loud','loudHelp','loudLabel','stereo','stereoHelp','stereoLabel','legend','legendHelp','start','waiting','linked','ready','failed','current','maximum','over','collecting','noReading','noCorrelation','correlation','mono'];
 const dictionaries={
  pt:[
   'Medição de Estúdio','Pico real, intensidade e campo estéreo da gravação original.',
   '9 · Pico real (dBTP)','Vermelho a partir de −1 dBTP. Escala até +9. O marcador dourado mostra o pico máximo até à posição atual.','Pico real do canal esquerdo e direito',
   '10 · Intensidade (LUFS)','Intensidade sonora percebida numa janela móvel de 3 segundos.','Curva de intensidade sonora ao longo da obra',
   '11 · Campo estéreo','Energia central e lateral. Uma correlação negativa pede atenção ao ouvir em mono.','Elipse do campo estéreo e indicador de correlação',
   'Como ler estes gráficos','O pico real é estimado com sobreamostragem de 4× em janelas de 200 ms. O vermelho assinala a referência de −1 dBTP. A intensidade usa a janela de 3 segundos do EBU R128. A elipse representa energia central e lateral e correlação. É uma leitura estéreo.',
   'Ir para o leitor para começar a ouvir','A preparar as medições.','Medições do WAV original sincronizadas com o leitor.','Medições prontas. Inicia a reprodução para acompanhar os gráficos.','Não foi possível carregar as medições de estúdio.',
   'Atual','Máx. até aqui','Acima da escala','A reunir os primeiros 3 s','Sem leitura neste ponto','Sem correlação mensurável','Correlação','Atenção em mono'],
  en:[
   'Studio metering','True peak, loudness and stereo field of the original recording.',
   '9 · True peak (dBTP)','Red starts at −1 dBTP. The scale goes to +9. The gold marker shows the highest peak up to the current position.','Left and right channel true peaks',
   '10 · Loudness (LUFS)','Perceived loudness over a moving 3-second window.','Loudness curve across the recording',
   '11 · Stereo field','Mid and side energy. Negative correlation calls for care when listening in mono.','Stereo field ellipse and correlation indicator',
   'How to read these charts','True peak is estimated using 4× oversampling in 200 ms windows. Red marks the −1 dBTP reference. Loudness uses the EBU R128 3-second window. The ellipse shows mid and side energy and correlation in stereo.',
   'Go to the player to start listening','Preparing measurements.','Measurements from the original WAV are synced to the player.','Measurements ready. Start playback to follow the charts.','Studio measurements could not be loaded.',
   'Current','Max so far','Above scale','Collecting the first 3 s','No reading here','No measurable correlation','Correlation','Check in mono'],
  es:[
   'Medición de estudio','Pico verdadero, sonoridad y campo estéreo de la grabación original.',
   '9 · Pico verdadero (dBTP)','El rojo empieza en −1 dBTP. La escala llega a +9. El marcador dorado indica el pico máximo hasta la posición actual.','Pico verdadero de los canales izquierdo y derecho',
   '10 · Sonoridad (LUFS)','Sonoridad percibida en una ventana móvil de 3 segundos.','Curva de sonoridad de la grabación',
   '11 · Campo estéreo','Energía central y lateral. Una correlación negativa requiere atención al escuchar en mono.','Elipse del campo estéreo e indicador de correlación',
   'Cómo leer estos gráficos','El pico verdadero se estima con sobremuestreo de 4× en ventanas de 200 ms. El rojo marca la referencia de −1 dBTP. La sonoridad usa la ventana de 3 segundos de EBU R128. La elipse muestra la energía central y lateral y la correlación en estéreo.',
   'Ir al reproductor para escuchar','Preparando las mediciones.','Las mediciones del WAV original están sincronizadas con el reproductor.','Mediciones listas. Inicia la reproducción para seguir los gráficos.','No se pudieron cargar las mediciones de estudio.',
   'Actual','Máx. hasta aquí','Fuera de escala','Recogiendo los primeros 3 s','Sin lectura en este punto','Sin correlación medible','Correlación','Revisar en mono'],
  fr:[
   'Mesures de studio','Crête vraie, sonie et champ stéréo de l’enregistrement original.',
   '9 · Crête vraie (dBTP)','Le rouge commence à −1 dBTP. L’échelle va jusqu’à +9. Le repère doré indique la crête maximale atteinte à cet instant.','Crêtes vraies des canaux gauche et droit',
   '10 · Sonie (LUFS)','Sonie perçue sur une fenêtre glissante de 3 secondes.','Courbe de sonie de l’enregistrement',
   '11 · Champ stéréo','Énergie centrale et latérale. Une corrélation négative mérite une vérification en mono.','Ellipse du champ stéréo et indicateur de corrélation',
   'Comment lire ces graphiques','La crête vraie est estimée par suréchantillonnage 4× sur des fenêtres de 200 ms. Le rouge indique le seuil de référence de −1 dBTP. La sonie suit la fenêtre EBU R128 de 3 secondes. L’ellipse représente l’énergie centrale et latérale et la corrélation en stéréo.',
   'Aller au lecteur pour écouter','Préparation des mesures.','Les mesures du WAV original sont synchronisées avec le lecteur.','Mesures prêtes. Lancez la lecture pour suivre les graphiques.','Impossible de charger les mesures de studio.',
   'Actuel','Maximum atteint','Hors échelle','Collecte des 3 premières secondes','Pas de mesure à cet instant','Aucune corrélation mesurable','Corrélation','Vérifier en mono'],
  de:[
   'Studiomessung','True Peak, Lautheit und Stereofeld der Originalaufnahme.',
   '9 · True Peak (dBTP)','Der rote Bereich beginnt bei −1 dBTP. Die Skala reicht bis +9. Die goldene Markierung zeigt den höchsten Peak bis zur aktuellen Position.','True Peak des linken und rechten Kanals',
   '10 · Lautheit (LUFS)','Wahrgenommene Lautheit in einem gleitenden 3‑Sekunden‑Fenster.','Lautheitskurve der Aufnahme',
   '11 · Stereofeld','Mitten- und Seitenenergie. Bei negativer Korrelation empfiehlt sich eine Kontrolle in Mono.','Stereofeldellipse und Korrelationsanzeige',
   'So liest du die Diagramme','True Peak wird mit vierfachem Oversampling in 200‑ms‑Fenstern geschätzt. Rot markiert den Referenzwert von −1 dBTP. Die Lautheit verwendet das 3‑Sekunden‑Fenster nach EBU R128. Die Ellipse zeigt Mitten- und Seitenenergie sowie Korrelation in Stereo.',
   'Zum Player und Wiedergabe starten','Messwerte werden vorbereitet.','Die Messwerte der Original-WAV sind mit dem Player synchronisiert.','Messwerte bereit. Starte die Wiedergabe, um die Diagramme zu verfolgen.','Die Studiomesswerte konnten nicht geladen werden.',
   'Aktuell','Bisheriges Maximum','Außerhalb der Skala','Erste 3 Sekunden werden erfasst','Hier kein Messwert','Keine messbare Korrelation','Korrelation','In Mono prüfen'],
  ja:[
   'スタジオ測定','オリジナル音源のトゥルーピーク、ラウドネス、ステレオ音場。',
   '9 · トゥルーピーク（dBTP）','−1 dBTPから赤色で表示します。目盛りは+9までです。金色のマーカーは現在の位置までの最大値を示します。','左右チャンネルのトゥルーピーク',
   '10 · ラウドネス（LUFS）','3秒間の移動窓で測る知覚上の音の大きさ。','音源全体のラウドネス曲線',
   '11 · ステレオ音場','中央成分と側方成分のエネルギー。相関が負の場合はモノラルで確認してください。','ステレオ音場の楕円と相関表示',
   'グラフの見方','トゥルーピークは200ミリ秒ごとに4倍のオーバーサンプリングで推定します。赤色は基準の−1 dBTPを示します。ラウドネスはEBU R128の3秒窓を使用します。楕円はステレオの中央・側方のエネルギーと相関を示します。',
   'プレーヤーへ移動して再生','測定データを準備しています。','オリジナルWAVの測定値がプレーヤーと同期しています。','測定データの準備ができました。再生するとグラフが追従します。','スタジオ測定データを読み込めませんでした。',
   '現在値','これまでの最大値','目盛りの範囲外','最初の3秒間を集計中','この位置の測定値なし','相関を測定できません','相関','モノラルで確認'],
  zh:[
   '录音室测量','原始录音的真峰值、响度和立体声声场。',
   '9 · 真峰值（dBTP）','红色区域从 −1 dBTP 开始，刻度延伸至 +9。金色标记表示截至当前位置的最高峰值。','左右声道的真峰值',
   '10 · 响度（LUFS）','在 3 秒滑动窗口内测得的感知响度。','整首录音的响度曲线',
   '11 · 立体声声场','中间与侧向能量。相关性为负时，请用单声道复听。','立体声声场椭圆和相关性指示器',
   '如何阅读这些图表','真峰值使用 200 毫秒窗口和 4 倍过采样估算。红色标出 −1 dBTP 参考值。响度采用 EBU R128 的 3 秒窗口。椭圆表示立体声的中间与侧向能量及相关性。',
   '前往播放器开始收听','正在准备测量数据。','原始 WAV 的测量数据已与播放器同步。','测量数据已就绪。开始播放即可查看图表变化。','无法加载录音室测量数据。',
   '当前值','截至此处的最大值','超出刻度范围','正在收集前 3 秒的数据','此处无读数','无可测量的相关性','相关性','请用单声道检查'],
  ar:[
   'قياسات الاستوديو','الذروة الحقيقية والجهارة ومجال الاستريو للتسجيل الأصلي.',
   '٩ · الذروة الحقيقية (dBTP)','يبدأ اللون الأحمر عند ‎−1 dBTP ويمتد المقياس إلى ‎+9. تشير العلامة الذهبية إلى أعلى ذروة حتى الموضع الحالي.','الذروة الحقيقية للقناتين اليسرى واليمنى',
   '١٠ · الجهارة (LUFS)','الجهارة المدركة ضمن نافذة متحركة مدتها 3 ثوانٍ.','منحنى الجهارة خلال التسجيل',
   '١١ · مجال الاستريو','طاقة الوسط والجانبين. الارتباط السالب يستدعي التحقق عند الاستماع أحادي القناة.','الشكل البيضاوي لمجال الاستريو ومؤشر الارتباط',
   'كيفية قراءة هذه المخططات','تُقدَّر الذروة الحقيقية بزيادة معدل أخذ العينات أربع مرات في نوافذ من 200 مللي ثانية. يبيّن الأحمر القيمة المرجعية ‎−1 dBTP. تتبع الجهارة نافذة EBU R128 البالغة 3 ثوانٍ. يوضح الشكل البيضاوي طاقة الوسط والجانبين والارتباط في الاستريو.',
   'انتقل إلى المشغّل لبدء الاستماع','جارٍ تجهيز القياسات.','قياسات ملف WAV الأصلي متزامنة مع المشغّل.','القياسات جاهزة. ابدأ التشغيل لمتابعة المخططات.','تعذّر تحميل قياسات الاستوديو.',
   'الحالي','أعلى قيمة حتى الآن','خارج نطاق المقياس','جارٍ جمع أول 3 ثوانٍ','لا توجد قراءة هنا','لا يوجد ارتباط قابل للقياس','الارتباط','تحقّق بالصوت الأحادي'],
  ru:[
   'Студийные измерения','Истинный пик, громкость и стереополе оригинальной записи.',
   '9 · Истинный пик (dBTP)','Красная зона начинается с −1 dBTP. Шкала доходит до +9. Золотой маркер показывает максимальный пик к текущему моменту.','Истинный пик левого и правого каналов',
   '10 · Громкость (LUFS)','Воспринимаемая громкость в скользящем окне длительностью 3 секунды.','График громкости записи',
   '11 · Стереополе','Энергия центральной и боковой составляющих. При отрицательной корреляции проверьте звучание в моно.','Эллипс стереополя и индикатор корреляции',
   'Как читать эти графики','Истинный пик оценивается с четырёхкратной передискретизацией в окнах по 200 мс. Красная зона отмечает порог −1 dBTP. Громкость измеряется в трёхсекундном окне EBU R128. Эллипс показывает энергию центральной и боковой составляющих и корреляцию в стерео.',
   'Перейти к проигрывателю','Подготовка измерений.','Измерения исходного WAV синхронизированы с проигрывателем.','Измерения готовы. Запустите воспроизведение, чтобы следить за графиками.','Не удалось загрузить студийные измерения.',
   'Сейчас','Максимум к этому моменту','За пределами шкалы','Сбор данных первых 3 секунд','Нет данных в этой точке','Нет измеримой корреляции','Корреляция','Проверьте в моно'],
  uk:[
   'Студійні вимірювання','Істинний пік, гучність і стереополе оригінального запису.',
   '9 · Істинний пік (dBTP)','Червона зона починається з −1 dBTP. Шкала сягає +9. Золотий маркер показує найбільший пік до поточного моменту.','Істинний пік лівого та правого каналів',
   '10 · Гучність (LUFS)','Сприймана гучність у ковзному вікні тривалістю 3 секунди.','Графік гучності запису',
   '11 · Стереополе','Енергія центральної та бічної складових. Якщо кореляція від’ємна, перевірте звучання в моно.','Еліпс стереополя та індикатор кореляції',
   'Як читати ці графіки','Істинний пік оцінюється з чотириразовою передискретизацією у вікнах по 200 мс. Червоний колір позначає поріг −1 dBTP. Гучність вимірюється у трисекундному вікні EBU R128. Еліпс показує енергію центральної та бічної складових і кореляцію у стерео.',
   'Перейти до програвача','Підготовка вимірювань.','Вимірювання оригінального WAV синхронізовано з програвачем.','Вимірювання готові. Почніть відтворення, щоб стежити за графіками.','Не вдалося завантажити студійні вимірювання.',
   'Зараз','Максимум до цього моменту','Поза межами шкали','Збір даних перших 3 секунд','Немає даних у цій точці','Немає вимірюваної кореляції','Кореляція','Перевірте в моно']
 };
 const normalize=value=>typeof value==='string'?value.toLowerCase().split('-')[0]:null;
 function resolve(requested,base='pt'){
  const preference=normalize(requested);
  const fallback=normalize(base);
  const lang=Object.hasOwn(dictionaries,preference)?preference:Object.hasOwn(dictionaries,fallback)?fallback:'pt';
  const text=Object.fromEntries(keys.map((key,i)=>[key,dictionaries[lang][i]]));
  return {lang,text,channels:lang==='pt'?['E','D']:['L','R'],locale:lang==='pt'?'pt-PT':lang==='ar'?'ar-u-nu-latn':lang};
 }
 function apply(pane, peakCard){
  const requested=globalThis.b6lEditorialWorkCopy?.locale || new URLSearchParams(location.search).get('lang');
  const copy=resolve(requested,document.documentElement.lang);
  pane.lang=copy.lang==='pt'?'pt-PT':copy.lang;
  for(const scope of peakCard?[pane,peakCard]:[pane]){
   scope.lang=pane.lang;
   for(const node of scope.querySelectorAll('[data-studio-copy]')){
    const key=node.dataset.studioCopy;
    const value=scope===peakCard&&key==='peak'?copy.text[key].replace(/^[9٩] · /,copy.lang==='ar'?'٣ · ':'3 · '):copy.text[key];
    node.textContent=value;
    node.dir='auto';
   }
   for(const node of scope.querySelectorAll('[data-studio-label]')){
    node.setAttribute('aria-label',copy.text[node.dataset.studioLabel]);
   }
  }
  for(const a of document.querySelectorAll('[data-rx-nav], .rx-catalog-shortcut')){
   const url=new URL(a.href,location.href);
   url.searchParams.set('lang',copy.lang);
   a.href=url.pathname+url.search+url.hash;
  }
  return copy;
 }
 globalThis.B6LRxStudioLanguage=Object.freeze({resolve,apply});
})();
