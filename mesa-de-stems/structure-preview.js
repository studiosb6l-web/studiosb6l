(() => {
  const root = document.getElementById('public-stems-structure');
  if (!root) return;
  const versions = {
    en: 'Preview · example only|Review & Master|Separation & delivery|Locked|Project setup|Audio file|Choose file|Mode|Standard|Layer level|Original only|Stereo WAV|Process audio|Finishing EQ|Music style|Neutral|Automatic EQ|Without EQ|With EQ|Timeline|Track height|Zoom|Original track|Bass|Percussion|Harmony|Example|Review suggested|Previous point|Next point|Play solo|Play in mix|Keep|Mute|Cut without shifting|Undo|Redo|Revert|Analysis|Chart height|Average level (RMS)|Dynamics|Frequency spectrum|Note confidence (estimate)|Enlarge|Close|Master confirmation|Confirm correction|Continue to separation|View Pro Business|This is an example of the first stage. No audio is uploaded or processed here.|A paid Pro Business subscription is required to process, edit and move to separation.|1 reviewed · 2 pending|Example only · Red means “listen here”, not “an error”.|Track review|Original|Approved master · no clipping target|Finish your review before moving to separation.|Example project · 03:24',
    pt: 'Demonstração · apenas exemplo|Revisão & Master|Separação e entrega|Bloqueado|Configuração do projeto|Ficheiro de áudio|Escolher ficheiro|Modo|Padrão|Nível de camadas|Só original|WAV estéreo|Processar áudio|EQ de finalização|Estilo musical|Neutro|EQ automático|Sem EQ|Com EQ|Linha do tempo|Altura das pistas|Zoom|Pista original|Baixo|Percussão|Harmonia|Exemplo|Revisão sugerida|Ponto anterior|Próximo ponto|Ouvir isolado|Ouvir em contexto|Manter|Silenciar|Cortar sem desalinhar|Desfazer|Refazer|Reverter|Análise|Altura dos gráficos|Nível médio (RMS)|Dinâmica|Espectro de frequências|Confiança da nota (estimativa)|Ampliar|Fechar|Confirmação do Master|Confirmo correção|Avançar para separação|Ver Pro Business|Este é um exemplo da primeira etapa. Aqui não é enviado nem processado áudio.|É necessário um plano Pro Business pago para processar, editar e avançar para a separação.|1 revisto · 2 pendentes|Apenas exemplo · Vermelho significa «ouve aqui», não «está errado».|Revisão da pista|Original|Master aprovado · objetivo sem clipping|Conclui a revisão antes de avançar para a separação.|Projeto de exemplo · 03:24',
    es: 'Demostración · solo un ejemplo|Revisión y máster|Separación y entrega|Bloqueado|Configuración del proyecto|Archivo de audio|Elegir archivo|Modo|Estándar|Nivel de capas|Solo original|WAV estéreo|Procesar audio|EQ final|Estilo musical|Neutro|EQ automático|Sin EQ|Con EQ|Línea de tiempo|Altura de pistas|Zoom|Pista original|Bajo|Percusión|Armonía|Ejemplo|Revisión sugerida|Punto anterior|Punto siguiente|Escuchar aislado|Escuchar en contexto|Mantener|Silenciar|Cortar sin desplazar|Deshacer|Rehacer|Revertir|Análisis|Altura de gráficos|Nivel medio (RMS)|Dinámica|Espectro de frecuencias|Confianza de la nota (estimación)|Ampliar|Cerrar|Confirmación del máster|Confirmar corrección|Continuar a la separación|Ver Pro Business|Este es un ejemplo de la primera etapa. Aquí no se sube ni se procesa audio.|Necesitas un plan Pro Business de pago para procesar, editar y avanzar a la separación.|1 revisado · 2 pendientes|Solo un ejemplo · El rojo significa «escucha aquí», no «hay un error».|Revisión de pista|Original|Máster aprobado · objetivo sin saturación|Termina la revisión antes de pasar a la separación.|Proyecto de ejemplo · 03:24'
,
    fr: "Aperçu · exemple|Révision et mastering|Séparation et livraison|Verrouillé|Configuration du projet|Fichier audio|Choisir un fichier|Mode|Standard|Niveau des couches|Original uniquement|WAV stéréo|Traiter le son|Égalisation finale|Genre musical|Neutre|Égalisation automatique|Sans EQ|Avec EQ|Chronologie|Hauteur des pistes|Zoom|Piste originale|Basse|Percussions|Harmonie|Exemple|Passage à écouter|Point précédent|Point suivant|Écouter en solo|Écouter dans le mixage|Conserver|Couper le son|Couper sans décaler|Annuler|Rétablir|Restaurer|Analyse|Hauteur des graphiques|Niveau moyen (RMS)|Dynamique|Spectre des fréquences|Confiance de la note (estimation)|Agrandir|Fermer|Confirmation du master|Confirmer la correction|Passer à la séparation|Voir Pro Business|Ceci est un exemple. Aucun fichier audio n’est envoyé ni traité.|Un abonnement Pro Business payant est nécessaire pour traiter, modifier et séparer.|1 revu · 2 à revoir|Exemple uniquement · Le rouge signale un passage à écouter, pas une erreur.|Révision de la piste|Original|Master approuvé · sans saturation visée|Terminez la révision avant de passer à la séparation.|Projet d’exemple · 03:24",
    de: "Vorschau · nur Beispiel|Überprüfung und Mastering|Trennung und Ausgabe|Gesperrt|Projekteinstellungen|Audiodatei|Datei auswählen|Modus|Standard|Ebenen|Nur Original|Stereo-WAV|Audio verarbeiten|Finaler EQ|Musikstil|Neutral|Automatischer EQ|Ohne EQ|Mit EQ|Zeitleiste|Spurhöhe|Zoom|Originalspur|Bass|Schlagwerk|Harmonie|Beispiel|Prüfung empfohlen|Vorheriger Punkt|Nächster Punkt|Solo anhören|Im Mix anhören|Beibehalten|Stummschalten|Ohne Verschieben schneiden|Rückgängig|Wiederholen|Zurücksetzen|Analyse|Diagrammhöhe|Durchschnittspegel (RMS)|Dynamik|Frequenzspektrum|Erkennungssicherheit (geschätzt)|Vergrößern|Schließen|Master bestätigen|Korrektur bestätigen|Zur Trennung|Pro Business ansehen|Dies ist ein Beispiel. Es wird kein Audio hochgeladen oder verarbeitet.|Zum Bearbeiten, Verarbeiten und Trennen ist ein kostenpflichtiges Pro-Business-Abo nötig.|1 geprüft · 2 offen|Nur Beispiel · Rot bedeutet „hier anhören“, nicht „Fehler“.|Spurprüfung|Original|Bestätigter Master · Ziel ohne Clipping|Schließen Sie die Prüfung vor der Trennung ab.|Beispielprojekt · 03:24",
    ja: "プレビュー・サンプル|レビューとマスタリング|分離と納品|ロック中|プロジェクト設定|音声ファイル|ファイルを選択|モード|標準|レイヤー数|原音のみ|ステレオ WAV|音声を処理|仕上げ EQ|音楽ジャンル|ニュートラル|自動 EQ|EQ なし|EQ あり|タイムライン|トラックの高さ|ズーム|原音トラック|ベース|打楽器|ハーモニー|サンプル|試聴推奨|前のポイント|次のポイント|ソロで聴く|ミックスで聴く|そのまま|ミュート|位置をずらさずカット|元に戻す|やり直す|復元|分析|グラフの高さ|平均レベル (RMS)|ダイナミクス|周波数スペクトル|音程検出の信頼度（推定）|拡大|閉じる|マスターの確定|修正を確定|分離へ進む|Pro Businessを見る|これはサンプルです。音声のアップロードや処理は行われません。|処理・編集・分離には有料のPro Businessプランが必要です。|確認済み 1 件 · 未確認 2 件|サンプルのみ。赤は「要試聴」を示し、エラーではありません。|トラックの確認|原音|確定マスター · クリッピングを回避|分離の前にレビューを完了してください。|サンプルプロジェクト · 03:24",
    zh: "预览 · 仅示例|审听与母带|分离与交付|已锁定|项目设置|音频文件|选择文件|模式|标准|音轨层级|仅原始音轨|立体声 WAV|处理音频|最终均衡|音乐风格|中性|自动均衡|无均衡|有均衡|时间轴|音轨高度|缩放|原始音轨|贝斯|打击乐|和声|示例|建议试听|上一处|下一处|单独试听|在混音中试听|保留|静音|剪切但不移位|撤销|重做|恢复|分析|图表高度|平均电平 (RMS)|动态|频谱|音高置信度（估算）|放大|关闭|确认母带|确认修正|继续分离|查看 Pro Business|这只是示例，不上传或处理音频。|处理、编辑和分离需要付费的 Pro Business 订阅。|已审听 1 处 · 待审听 2 处|仅示例。红色表示「请试听此处」，不代表错误。|音轨审听|原始|已确认母带 · 目标是不削波|请完成审听再进入分离。|示例项目 · 03:24",
    ar: "معاينة · مثال فقط|المراجعة والإتقان|الفصل والتسليم|مقفل|إعداد المشروع|الملف الصوتي|اختيار ملف|الوضع|قياسي|مستوى الطبقات|الأصل فقط|WAV استريو|معالجة الصوت|معادل نهائي|النمط الموسيقي|محايد|معادلة تلقائية|بدون معادلة|مع معادلة|المخطط الزمني|ارتفاع المسارات|تكبير|المسار الأصلي|الباس|الإيقاع|الهارموني|مثال|يُقترح الاستماع|النقطة السابقة|النقطة التالية|استماع منفرد|استماع مع المزيج|إبقاء|كتم|قص دون إزاحة|تراجع|إعادة|استعادة|التحليل|ارتفاع الرسوم|المستوى المتوسط (RMS)|الديناميكيات|الطيف الترددي|الثقة في النغمة (تقدير)|تكبير|إغلاق|تأكيد الماستر|تأكيد التصحيح|المتابعة إلى الفصل|عرض Pro Business|هذا مثال فقط. لا يتم رفع الصوت أو معالجته.|تتطلب المعالجة والتحرير والفصل اشتراك Pro Business مدفوعًا.|راجعت نقطة · نقطتان قيد المراجعة|مثال فقط. الأحمر يعني «استمع هنا» وليس «هناك خطأ».|مراجعة المسار|الأصلي|الماستر المعتمد · الهدف تفادي التشبع|أكمل المراجعة قبل الانتقال إلى الفصل.|مشروع تجريبي · 03:24",
    ru: "Предпросмотр · только пример|Проверка и мастеринг|Разделение и экспорт|Заблокировано|Настройки проекта|Аудиофайл|Выбрать файл|Режим|Стандартный|Уровень слоёв|Только оригинал|Стерео WAV|Обработать аудио|Финальный эквалайзер|Музыкальный стиль|Нейтральный|Автоматический EQ|Без EQ|С EQ|Шкала времени|Высота дорожек|Масштаб|Исходная дорожка|Бас|Ударные|Гармония|Пример|Рекомендуем прослушать|Предыдущая точка|Следующая точка|Слушать соло|Слушать в миксе|Оставить|Заглушить|Вырезать без сдвига|Отменить|Повторить|Восстановить|Анализ|Высота графиков|Средний уровень (RMS)|Динамика|Спектр частот|Уверенность определения ноты (оценка)|Увеличить|Закрыть|Подтверждение мастера|Подтвердить правку|Перейти к разделению|Смотреть Pro Business|Это пример. Аудио не загружается и не обрабатывается.|Для обработки, редактирования и разделения нужна платная подписка Pro Business.|1 проверена · 2 ожидают проверки|Только пример: красный цвет значит «послушайте здесь», а не «ошибка».|Проверка дорожки|Оригинал|Утверждённый мастер · цель без клиппинга|Завершите проверку, прежде чем перейти к разделению.|Пример проекта · 03:24",
    uk: "Перегляд · лише приклад|Перевірка й мастеринг|Розділення та експорт|Заблоковано|Налаштування проєкту|Аудіофайл|Вибрати файл|Режим|Стандартний|Рівень шарів|Лише оригінал|Стерео WAV|Обробити аудіо|Фінальний еквалайзер|Музичний стиль|Нейтральний|Автоматичний EQ|Без EQ|З EQ|Шкала часу|Висота доріжок|Масштаб|Початкова доріжка|Бас|Ударні|Гармонія|Приклад|Радимо прослухати|Попередня точка|Наступна точка|Слухати соло|Слухати в міксі|Залишити|Вимкнути звук|Вирізати без зсуву|Скасувати|Повторити|Відновити|Аналіз|Висота графіків|Середній рівень (RMS)|Динаміка|Спектр частот|Упевненість визначення ноти (оцінка)|Збільшити|Закрити|Підтвердження мастера|Підтвердити правку|Перейти до розділення|Переглянути Pro Business|Це приклад. Аудіо не завантажується й не обробляється.|Для обробки, редагування й розділення потрібна платна підписка Pro Business.|1 перевірено · 2 очікують|Лише приклад: червоний колір означає «послухайте тут», а не «помилка».|Перевірка доріжки|Оригінал|Підтверджений мастер · ціль без кліпінгу|Завершіть перевірку, перш ніж перейти до розділення.|Приклад проєкту · 03:24"
  };
  const lang = document.getElementById('landingLanguage');
  const lock = '<span class="sp-lock" aria-hidden="true">🔒</span>';
  const grid = '<path d="M0 25H320M0 50H320M0 75H320M0 99H320" fill="none" stroke="#43516a" stroke-dasharray="3 4" opacity=".65"/>';
  const wave = (kind = 0, chart = false) => {
    const n = chart ? 49 : 129;
    const points = Array.from({length:n}, (_,i) => {
      const t = i/(n-1), strength = .13 + .63*Math.sin(t*7.9+kind)**2 + .17*Math.sin(i*1.35)**2;
      const y = !chart ? 50 + 50*strength*Math.sin(i*2.35+kind) : (kind===2 ? 18 + t*76 + 11*Math.sin(i*1.8) : 69 - strength*58 + kind*3);
      return (t*320).toFixed(1)+','+y.toFixed(1);
    }).join(' ');
    const colors = ['#72d8c5','#f0c77c','#9bb9f7','#cfb0ff'];
    if (chart && kind===2) {
      const bars = Array.from({length:32},(_,i) => {const y = 16+i*2.5+12*Math.sin(i*1.85)**2; return '<rect x="'+(i*10)+'" y="'+y.toFixed(1)+'" width="6" height="'+Math.max(3,98-y).toFixed(1)+'" rx="1" fill="'+colors[kind]+'"/>';}).join('');
      return '<svg aria-hidden="true" viewBox="0 0 320 100" preserveAspectRatio="none">'+grid+bars+'</svg>';
    }
    return '<svg aria-hidden="true" viewBox="0 0 320 100" preserveAspectRatio="none">'+(chart?grid:'<path d="M0 50H320" stroke="#536b81"/>')+'<polyline points="'+points+'" fill="none" stroke="'+colors[kind]+'" stroke-width="'+(chart?2.3:1.6)+'" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  };
  function render() {
    const locale = (lang?.value || document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    const t = (versions[locale] || versions.en).split('|');
    const [master,demo] = ({
      en:['Approved master','Listen to the demo'],pt:['Master aprovado','Ouvir a demonstração'],es:['Máster aprobado','Escuchar la demostración'],
      fr:['Master approuvé','Écouter la démonstration'],de:['Freigegebener Master','Demo anhören'],ja:['承認済みマスター','デモを聴く'],
      zh:['已确认的母带','收听演示'],ar:['الماستر المعتمد','استمع إلى العرض'],ru:['Утверждённый мастер','Послушать демо'],uk:['Затверджений мастер','Послухати демо']
    })[locale] || ['Approved master','Listen to the demo'];

    root.dir = locale === 'ar' ? 'rtl' : 'ltr';
    const button = (i, attr='', adorn='') => '<button type="button" '+attr+'>'+adorn+t[i]+'</button>';
    const action = (i, cls='') => button(i,'data-sp-gate class="'+cls+'"');
    const config = (title, val) => '<div class="sp-config"><span>'+t[title]+'</span><button type="button" data-sp-gate aria-label="'+t[title]+': '+val+'">'+val+' <span aria-hidden="true">⌄</span></button></div>';
    const slider = (i, prop, min,max,def) => '<label>'+t[i]+' <input type="range" min="'+min+'" max="'+max+'" value="'+def+'" data-sp-range="'+prop+'"></label>';
    root.innerHTML = '<header class="sp-head"><span class="sp-badge">'+t[0]+'</span><h2>'+t[1]+'</h2><p>'+t[50]+'</p><a class="sp-cta" href="/#b6l-membership-preview">'+t[49]+'</a></header>'+
      '<div class="sp-steps"><div aria-current="step"><b>01</b> '+t[1]+'</div>'+button(2,'data-sp-gate aria-label="'+t[2]+': '+t[3]+'"','<b>02</b> '+lock)+'</div>'+
      '<section class="sp-panel"><h3>'+t[4]+'</h3><div class="sp-fields">'+config(5,t[6])+config(7,t[8])+config(9,t[10])+config(11,'24-bit · 48 kHz')+action(12,'sp-gold')+'</div></section>'+
      '<section class="sp-panel"><h3>'+t[13]+'</h3><div class="sp-fields">'+config(14,t[15])+action(16)+action(17)+action(18)+'</div></section>'+
      '<div class="sp-work"><section class="sp-panel sp-timeline"><div class="sp-panel-head"><h3>'+t[19]+'</h3><small>'+t[58]+'</small></div><div class="sp-ranges">'+slider(20,'lane',42,88,49)+slider(21,'zoom',100,225,100)+'</div>'+
      '<p class="sp-hint"><i></i>'+t[53]+'</p><div tabindex="0" class="sp-scroll" aria-label="'+t[19]+'"><div class="sp-tracks"><div class="sp-ruler"><span>0:00</span><span>0:51</span><span>1:42</span><span>2:33</span><span>3:24</span></div>'+
      [22,23,24,25].map((i,j)=>'<div class="sp-track"><button type="button" data-sp-track="'+j+'" aria-pressed="'+(j===0)+'">'+t[i]+'</button><div class="sp-wave">'+wave(j)+((j!==0)?'<button type="button" class="sp-flag" style="--at:'+[0,27,56,74][j]+'%;--len:'+([0,8,7,9][j])+'%" data-sp-point="'+j+'" aria-label="'+t[27]+' · '+t[i]+'"></button>':'')+'</div></div>').join('')+
      '</div></div><div class="sp-review"><div class="sp-panel-head"><h4>'+t[54]+'</h4><small>'+t[52]+'</small></div><div class="sp-selected" aria-live="polite">'+t[22]+' · '+t[55]+'</div><div class="sp-actions">'+button(28,'data-sp-move="-1"')+button(29,'data-sp-move="1"')+[30,31,32,33,34,35,36,37].map(i=>action(i)).join('')+ '</div></div></section>'+
      '<aside class="sp-panel"><div class="sp-panel-head"><h3>'+t[38]+'</h3><small>'+t[26]+'</small></div><div class="sp-ranges">'+slider(39,'graph',48,120,62)+'</div><div class="sp-graphs">'+t.slice(40,44).map((name,i)=>'<div class="sp-chart"><div class="sp-panel-head"><h4>'+name+'</h4><button type="button" data-sp-graph="'+i+'" aria-label="'+t[44]+': '+name+'">+</button></div>'+wave(i,true)+'</div>').join('')+'</div></aside></div>'+
      '<section class="sp-panel sp-master"><div><h3>'+t[46]+'</h3><p>'+t[57]+'</p><small>−2.0 dBFS · WAV Stereo · 24-bit / 48 kHz</small></div><div class="sp-actions">'+action(47,'sp-gold')+button(48,'data-sp-gate',lock)+'</div></section>'+
      '<section class="sp-panel sp-master sp-som2030"><div><h3>Som 2030</h3><span class="sp-badge">'+t[0]+'</span></div><div class="sp-actions"><span class="sp-badge">'+master+' · ON</span><span class="sp-badge">Som 2030 · OFF</span><a class="sp-cta" href="/som-2030/?lang='+encodeURIComponent(locale)+'">'+demo+'</a></div></section>'+
      '<dialog class="sp-dialog" aria-labelledby="sp-dialog-heading"><div class="sp-panel-head"><h3 id="sp-dialog-heading"></h3><form method="dialog"><button type="submit" aria-label="'+t[45]+'">✕</button></form></div><div class="sp-dialog-body"></div></dialog>';
    const dialog = root.querySelector('dialog'), body = dialog.querySelector('.sp-dialog-body'), title = dialog.querySelector('h3');
    let trigger = null, current = 0;
    dialog.addEventListener('close',()=>trigger?.focus());
    const select = n => {
      current = n;
      root.querySelectorAll('[data-sp-track]').forEach(x=>x.setAttribute('aria-pressed', Number(x.dataset.spTrack)===n));
      root.querySelectorAll('[data-sp-point]').forEach(x=>x.classList.toggle('is-current',Number(x.dataset.spPoint)===n));
      root.querySelector('.sp-selected').textContent = t[22+n]+' · '+(n?t[27]+' · '+['','0:55–1:11','1:54–2:08','2:31–2:49'][n]:t[55]);
    };
    root.onclick = e => {
      const b = e.target.closest('button');
      if(!b) return;
      const d = b.dataset;
      if(d.spTrack!==undefined || d.spPoint!==undefined) select(Number(d.spTrack ?? d.spPoint));
      if(d.spMove!==undefined) select(current===0?(Number(d.spMove)>0?1:3):1+(current-1+Number(d.spMove)+3)%3);
      if(d.spGate!==undefined || d.spGraph!==undefined) {
        trigger=b;
        title.textContent = d.spGate!==undefined?'Pro Business':t[40+Number(d.spGraph)];
        body.innerHTML = d.spGate!==undefined?'<p>'+t[51]+'</p><a class="sp-cta" href="/#b6l-membership-preview">'+t[49]+'</a>':wave(Number(d.spGraph),true)+'<p>'+t[0]+'</p>';
        dialog.showModal();
      }
    };
    root.oninput = e => {
      const r=e.target.dataset.spRange;
      if(r) root.style.setProperty('--sp-'+r,e.target.value+(r==='zoom'?'%':'px'));
    };
    ['lane','graph','zoom'].forEach(r=>root.style.removeProperty('--sp-'+r));
  }
  render();
  lang?.addEventListener('change',render);
})();
