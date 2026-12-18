(() => {
 const copy={
  pt:['ESTÚDIO','Mesa de Stems & Master','Revê a tua mistura, separa voz e instrumentos e exporta em WAV estéreo de 24 bits.','Pro Business: 5 músicas por mês.','Acesso à Mesa','Abrir Mesa de Stems','Ver planos','Página principal'],
  en:['STUDIO','Stems & Master Desk','Review your mix, separate vocals and instruments, and export in 24-bit stereo WAV.','Pro Business: 5 tracks per month.','Studio access','Open the Stems Desk','View plans','Home'],
  es:['ESTUDIO','Mesa de Stems y Máster','Revisa tu mezcla, separa la voz y los instrumentos y exporta en WAV estéreo de 24 bits.','Pro Business: 5 canciones al mes.','Acceso a la mesa','Abrir Mesa de Stems','Ver planes','Inicio'],
  fr:['STUDIO','Atelier Stems et Master','Révisez votre mixage, séparez la voix et les instruments et exportez en WAV stéréo 24 bits.','Pro Business : 5 morceaux par mois.','Accès à l’atelier','Ouvrir l’atelier Stems','Voir les offres','Accueil'],
  de:['STUDIO','Stems- und Mastering-Studio','Prüfe deinen Mix, trenne Gesang und Instrumente und exportiere als 24-Bit-Stereo-WAV.','Pro Business: 5 Titel pro Monat.','Studiozugang','Stems-Studio öffnen','Tarife ansehen','Startseite'],
  ja:['スタジオ','ステム分離＆マスタリング','ミックスを確認し、ボーカルと楽器を分離して、24ビットのステレオWAVで書き出せます。','Pro Business：月5曲まで。','スタジオへのアクセス','スタジオを開く','プランを見る','ホーム'],
  zh:['工作室','分轨与母带工作台','检查混音，分离人声和乐器，然后导出为 24 位立体声 WAV。','Pro Business：每月 5 首。','工作台入口','打开分轨工作台','查看套餐','首页'],
  ar:['الاستوديو','منضدة فصل المسارات والماستر','راجع المزيج وافصل الصوت الغنائي عن الآلات وصدّر الملف بصيغة WAV ستيريو بدقة 24 بت.','Pro Business: خمس مقطوعات شهرياً.','الدخول إلى المنضدة','افتح منضدة فصل المسارات','عرض الخطط','الصفحة الرئيسية'],
  ru:['СТУДИЯ','Студия разделения и мастеринга','Проверьте микс, разделите вокал и инструменты и экспортируйте их в 24-битный стереофайл WAV.','Pro Business: 5 треков в месяц.','Доступ в студию','Открыть студию разделения','Посмотреть тарифы','Главная'],
  uk:['СТУДІЯ','Студія розділення й мастерингу','Перевірте мікс, розділіть вокал та інструменти й експортуйте їх у 24-бітний стереофайл WAV.','Pro Business: 5 треків на місяць.','Доступ до студії','Відкрити студію розділення','Переглянути тарифи','Головна']
 };
 const extra={
 pt:['Idioma','Revisão e master','Separar e exportar','Acede à Mesa de Stems & Master','Adere ao Pro Business para rever e masterizar o teu áudio, separar voz e instrumentos e descarregar stems alinhados. O plano inclui 5 músicas por mês.','Ver Pro Business','Já tens Pro Business? Abrir a Mesa','Fechar'],
 en:['Language','Review & master','Separate & export','Unlock the Stems & Master Desk','Subscribe to Pro Business to review and master your audio, separate vocals and instruments, and download aligned stems. Your plan includes 5 tracks per month.','View Pro Business','Already subscribed? Open the studio','Close'],
 es:['Idioma','Revisión y máster','Separar y exportar','Accede a la Mesa de Stems y Máster','Suscríbete a Pro Business para revisar y masterizar tu música, separar voces e instrumentos y descargar pistas alineadas. El plan incluye 5 canciones al mes.','Ver Pro Business','¿Ya tienes Pro Business? Abre la mesa','Cerrar'],
 fr:['Langue','Révision et mastering','Séparation et export','Accédez à l’atelier Stems et Master','Abonnez-vous à Pro Business pour réviser et masteriser vos morceaux, séparer la voix et les instruments et télécharger des pistes synchronisées. Votre offre inclut 5 morceaux par mois.','Voir Pro Business','Déjà abonné ? Ouvrir l’atelier','Fermer'],
 de:['Sprache','Mix prüfen und mastern','Trennen und exportieren','Stems- und Mastering-Studio freischalten','Mit Pro Business kannst du Audio prüfen und mastern, Gesang und Instrumente trennen und synchronisierte Spuren herunterladen. Enthalten sind 5 Titel pro Monat.','Pro Business ansehen','Bereits abonniert? Studio öffnen','Schließen'],
 ja:['言語','確認・マスタリング','分離・書き出し','ステム分離＆マスタリングを利用する','Pro Businessに登録すると、ミックスの確認とマスタリング、ボーカルと楽器の分離、同期したステムのダウンロードができます。月5曲まで利用できます。','Pro Businessを見る','登録済みの方：スタジオを開く','閉じる'],
 zh:['语言','检查与母带处理','分轨与导出','解锁分轨与母带工作台','订阅 Pro Business，即可检查音频、制作母带、分离人声和乐器并下载对齐的分轨。套餐包含每月 5 首。','查看 Pro Business','已订阅？打开工作台','关闭'],
 ar:['اللغة','المراجعة والماستر','الفصل والتصدير','افتح منضدة فصل المسارات والماستر','اشترك في Pro Business لمراجعة تسجيلك وإعداد الماستر وفصل الغناء والآلات وتنزيل المسارات المتزامنة. تشمل الخطة خمس مقطوعات شهرياً.','عرض Pro Business','هل اشتركت؟ افتح الاستوديو','إغلاق'],
 ru:['Язык','Проверка и мастеринг','Разделение и экспорт','Откройте студию разделения и мастеринга','Подпишитесь на Pro Business, чтобы проверять и мастерить аудио, разделять вокал и инструменты и скачивать синхронизированные дорожки. В тариф входят 5 треков в месяц.','Посмотреть Pro Business','Уже подписаны? Откройте студию','Закрыть'],
 uk:['Мова','Перевірка й мастеринг','Розділення й експорт','Відкрийте студію розділення й мастерингу','Оформіть Pro Business, щоб перевіряти й мастерити аудіо, розділяти вокал та інструменти й завантажувати синхронізовані доріжки. У план входить 5 треків на місяць.','Переглянути Pro Business','Вже маєте план? Відкрийте студію','Закрити']
 };
 const privacy={
  "pt": "No modo navegador, o áudio, a mistura e os ficheiros exportados são processados no teu dispositivo. A STUDIOSB6L não recebe nem guarda áudio, nomes de ficheiros ou histórico de descargas. Para o limite do plano, fica apenas o contador mensal de utilizações. Os ficheiros que guardas ficam no teu dispositivo.",
  "en": "In browser mode, audio, mixes and exports are processed on your device. STUDIOSB6L does not receive or store audio, file names or download history. Only the monthly usage count is kept to enforce the plan limit. The files you save stay on your device.",
  "es": "En el modo navegador, el audio, las mezclas y las exportaciones se procesan en tu dispositivo. STUDIOSB6L no recibe ni guarda audio, nombres de archivo ni historial de descargas. Solo se conserva el contador mensual de usos para aplicar el límite del plan. Los archivos que guardas quedan en tu dispositivo.",
  "fr": "En mode navigateur, l’audio, les mixages et les exports sont traités sur votre appareil. STUDIOSB6L ne reçoit ni ne conserve l’audio, les noms de fichiers ou l’historique des téléchargements. Seul le compteur mensuel d’utilisation est conservé pour appliquer la limite de l’offre. Les fichiers que vous enregistrez restent sur votre appareil.",
  "de": "Im Browsermodus werden Audio, Mixe und Exporte auf deinem Gerät verarbeitet. STUDIOSB6L empfängt oder speichert weder Audiodaten noch Dateinamen oder einen Downloadverlauf. Zur Einhaltung des Tariflimits wird nur die monatliche Nutzungsanzahl gespeichert. Gespeicherte Dateien bleiben auf deinem Gerät.",
  "ja": "ブラウザーモードでは、音声、ミックス、書き出しファイルはお使いの端末で処理されます。STUDIOSB6L は音声、ファイル名、ダウンロード履歴を受信・保存しません。プラン上限を適用するため、月ごとの利用回数のみを記録します。保存したファイルはお使いの端末に残ります。",
  "zh": "在浏览器模式下，音频、混音和导出文件均在你的设备上处理。STUDIOSB6L 不接收或保存音频、文件名或下载记录。为执行套餐用量限制，只保留每月使用次数。你保存的文件会留在自己的设备上。",
  "ar": "في وضع المتصفّح، تُعالَج الملفات الصوتية والمزائج وملفات التصدير على جهازك. لا تتلقّى STUDIOSB6L الصوت أو أسماء الملفات أو سجل التنزيلات، ولا تخزّنها. يُحتفَظ فقط بعدد الاستخدامات الشهري لتطبيق حد الخطة. تبقى الملفات التي تحفظها على جهازك.",
  "ru": "В режиме браузера аудио, миксы и экспортируемые файлы обрабатываются на вашем устройстве. STUDIOSB6L не получает и не хранит аудио, имена файлов или историю скачиваний. Для соблюдения лимита тарифа сохраняется только число использований за месяц. Сохранённые файлы остаются на вашем устройстве.",
  "uk": "У режимі браузера аудіо, мікси й експортовані файли обробляються на вашому пристрої. STUDIOSB6L не отримує й не зберігає аудіо, назви файлів або історію завантажень. Для дотримання ліміту плану зберігається лише кількість використань за місяць. Збережені файли залишаються на вашому пристрої."
};
 const by=id=>document.getElementById(id);
 const here=new URL(location.href);
 function paint(requested) {
  const key=(requested||'en').toLowerCase().split(/[-_]/)[0],lang=Object.hasOwn(copy,key)?key:'en';
  const [studio,heading,intro,,nav,open,plans,home]=copy[lang];
  const [language,review,separate,title,message,upgrade,member,close]=extra[lang];
  const arrow=lang==='ar'?' ←':' →';
  document.documentElement.lang=lang==='zh'?'zh-Hans':lang;
  document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.title=heading+' | STUDIOSB6L';
  by('landingLanguage').value=lang;
  for(const [id,value] of Object.entries({landingBrand:'STUDIOSB6L · '+studio,landingHeading:heading,landingIntro:intro,landingQuota:copy[lang][3], landingPrivacy:privacy[lang], 'member-enter':open+arrow,landingPlans:plans,landingHome:home,languageLabel:language,stageReview:review,stageSeparate:separate,gateTitle:title,gateIntro:message,gatePlans:upgrade+arrow,'open-stems':member}))by(id).textContent=value;
  by('closeGate').setAttribute('aria-label',close);
  by('landingNav').setAttribute('aria-label',nav);
  for(const id of ['member-enter','open-stems','landingPlans','gatePlans','landingHome']){
   const a=by(id),link=new URL(a.href);link.searchParams.set('lang',lang);a.href=link.href;
  }
 }
 let saved='';
 try { saved=localStorage.getItem('b6l-language-manual'); } catch {}
 paint(here.searchParams.get('lang')||saved);
 by('landingLanguage').addEventListener('change',event=>{
  const lang=event.currentTarget.value;here.searchParams.set('lang',lang);
  history.replaceState(history.state,'',here.href);
  try { localStorage.setItem('b6l-language-manual',lang); } catch {}
  paint(lang);
 });
 by('launchReview').addEventListener('click',()=>{
  const preview=by('public-stems-structure');preview?.focus({preventScroll:true});preview?.scrollIntoView({block:'start'});
 });
 by('launchSeparate').addEventListener('click',()=>by('accessDialog').showModal());
})();
