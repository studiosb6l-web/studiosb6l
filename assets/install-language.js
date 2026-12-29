(() => {
 'use strict';
 const copy={
  pt: ["Escolher idioma", "Instalar a aplicação STUDIOSB6L", "A plataforma internacional de música, artistas, bandas, concertos e oportunidades profissionais no teu dispositivo.", "Instalar STUDIOSB6L no Android", "Abre esta página no Google Chrome. No menu ⋮, escolhe Adicionar ao ecrã principal e depois Instalar, se disponível. Se estiveres no navegador do Facebook, abre primeiro a página no Chrome.", "iPhone e iPad", "Abre a página no Safari. Toca em Partilhar (se necessário, abre primeiro o menu da página), escolhe Adicionar ao ecrã principal, ativa Abrir como aplicação web se a opção aparecer e toca em Adicionar.", "Abrir STUDIOSB6L", "No iPhone e iPad, instala-se como aplicação web, não como ficheiro APK.", "Instalar por dispositivo", "Instalar a aplicação", "Instalar pelo Safari", "Instalação gratuita como aplicação web, sem passar por uma loja de aplicações.", "Partilhar aplicação", "Endereço oficial:", "Link copiado!", "Não foi possível copiar. Usa o endereço oficial abaixo."],
  en: ["Choose language", "Install the STUDIOSB6L app", "The international platform for music, artists, bands, concerts and professional opportunities, on your device.", "Install STUDIOSB6L on Android", "Open this page in Google Chrome. In the ⋮ menu, choose Add to Home screen, then Install if available. If you’re in Facebook’s browser, first open this page in Chrome.", "iPhone and iPad", "Open this page in Safari. Tap Share (open the page menu first if needed), choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.", "Open STUDIOSB6L", "On iPhone and iPad, it installs as a web app, not an APK file.", "Install by device", "Install the app", "Install from Safari", "Install the web app free, without an app store.", "Share app", "Official address:", "Link copied!", "Couldn’t copy the link. Use the official address below."],
  es: ["Elegir idioma", "Instalar la aplicación STUDIOSB6L", "La plataforma internacional de música, artistas, bandas, conciertos y oportunidades profesionales, en tu dispositivo.", "Instalar STUDIOSB6L en Android", "Abre esta página en Google Chrome. En el menú ⋮, elige Añadir a pantalla de inicio y después Instalar, si está disponible. Si estás en el navegador de Facebook, abre primero la página en Chrome.", "iPhone y iPad", "Abre la página en Safari. Toca Compartir (abre primero el menú de página si hace falta), elige Añadir a pantalla de inicio, activa Abrir como app web si aparece y toca Añadir.", "Abrir STUDIOSB6L", "En iPhone y iPad se instala como aplicación web, no como archivo APK.", "Instalar según el dispositivo", "Instalar la aplicación", "Instalar desde Safari", "Instala gratis la aplicación web, sin pasar por una tienda de aplicaciones.", "Compartir aplicación", "Dirección oficial:", "¡Enlace copiado!", "No se pudo copiar el enlace. Usa la dirección oficial de abajo."],
  fr: ["Choisir la langue", "Installer l’application STUDIOSB6L", "Retrouvez sur votre appareil la plateforme internationale de musique, d’artistes, de groupes, de concerts et d’opportunités professionnelles.", "Installer STUDIOSB6L sur Android", "Ouvrez cette page dans Google Chrome. Dans le menu ⋮, choisissez Ajouter à l’écran d’accueil, puis Installer si l’option est disponible. Depuis le navigateur Facebook, ouvrez d’abord la page dans Chrome.", "iPhone et iPad", "Ouvrez cette page dans Safari. Touchez Partager (ouvrez d’abord le menu de page si nécessaire), puis Sur l’écran d’accueil. Activez Ouvrir comme app web si l’option s’affiche et touchez Ajouter.", "Ouvrir STUDIOSB6L", "Sur iPhone et iPad, elle s’installe comme application web, sans fichier APK.", "Installer selon l’appareil", "Installer l’application", "Installer depuis Safari", "Installez gratuitement l’application web, sans passer par une boutique d’applications.", "Partager l’application", "Adresse officielle :", "Lien copié !", "Impossible de copier le lien. Utilisez l’adresse officielle ci-dessous."],
  de: ["Sprache wählen", "Die STUDIOSB6L-App installieren", "Die internationale Plattform für Musik, Künstler, Bands, Konzerte und berufliche Chancen auf deinem Gerät.", "STUDIOSB6L auf Android installieren", "Öffne diese Seite in Google Chrome. Wähle im Menü ⋮ Zum Startbildschirm hinzufügen und anschließend Installieren, falls verfügbar. Im Facebook-Browser öffnest du die Seite zuerst in Chrome.", "iPhone und iPad", "Öffne diese Seite in Safari. Tippe auf Teilen (falls nötig zuerst das Seitenmenü öffnen) und wähle Zum Home-Bildschirm. Aktiviere Als Web-App öffnen, wenn die Option angezeigt wird, und tippe auf Hinzufügen.", "STUDIOSB6L öffnen", "Auf iPhone und iPad wird sie als Web-App installiert, nicht als APK-Datei.", "Je nach Gerät installieren", "App installieren", "Über Safari installieren", "Installiere die Web-App kostenlos und ohne App-Store.", "App teilen", "Offizielle Adresse:", "Link kopiert!", "Der Link konnte nicht kopiert werden. Nutze die offizielle Adresse unten."],
  ja: ["言語を選択", "STUDIOSB6L アプリをインストール", "音楽、アーティスト、バンド、公演、仕事の機会をつなぐ国際プラットフォームをお使いの端末で。", "Android に STUDIOSB6L をインストール", "Google Chrome でこのページを開きます。⋮ メニューで「ホーム画面に追加」を選び、表示されたら「インストール」をタップします。Facebook のアプリ内ブラウザで開いている場合は、先に Chrome で開き直してください。", "iPhone と iPad", "Safari でこのページを開きます。必要ならページメニューを開いて「共有」をタップし、「ホーム画面に追加」を選びます。「Webアプリとして開く」が表示されたらオンにして、「追加」をタップします。", "STUDIOSB6L を開く", "iPhone と iPad では APK ファイルではなく、Web アプリとして追加されます。", "端末別にインストール", "アプリをインストール", "Safari からインストール", "アプリストアを使わずに無料で Web アプリをインストールできます。", "アプリを共有", "公式アドレス：", "リンクをコピーしました！", "リンクをコピーできませんでした。下の公式アドレスをご利用ください。"],
  zh: ["选择语言", "安装 STUDIOSB6L 应用", "在你的设备上使用汇集音乐、艺人、乐队、演出和职业机会的国际平台。", "在 Android 上安装 STUDIOSB6L", "在 Google Chrome 中打开此页面。点按 ⋮ 菜单，选择“添加到主屏幕”，如果显示“安装”，请点按它。如果正在使用 Facebook 内置浏览器，请先在 Chrome 中打开。", "iPhone 和 iPad", "在 Safari 中打开此页面。点按“分享”（必要时先打开页面菜单），选择“添加到主屏幕”。如有“作为网页应用打开”选项，请开启，然后点按“添加”。", "打开 STUDIOSB6L", "在 iPhone 和 iPad 上安装的是网页应用，不是 APK 文件。", "按设备安装", "安装应用", "通过 Safari 安装", "无需应用商店，即可免费安装网页应用。", "分享应用", "官方地址：", "链接已复制！", "无法复制链接。请使用下方的官方地址。"],
  ar: ["اختيار اللغة", "تثبيت تطبيق STUDIOSB6L", "المنصة الدولية للموسيقى والفنانين والفرق والحفلات والفرص المهنية على جهازك.", "تثبيت STUDIOSB6L على Android", "افتح هذه الصفحة في Google Chrome. من القائمة ⋮ اختر «إضافة إلى الشاشة الرئيسية»، ثم «تثبيت» إذا ظهر الخيار. إذا كنت تستخدم متصفح Facebook الداخلي، افتح الصفحة أولاً في Chrome.", "iPhone وiPad", "افتح هذه الصفحة في Safari. اضغط «مشاركة» (افتح قائمة الصفحة أولاً عند الحاجة)، ثم اختر «إضافة إلى الشاشة الرئيسية». فعّل «فتح كتطبيق ويب» إذا ظهر الخيار، ثم اضغط «إضافة».", "فتح STUDIOSB6L", "على iPhone وiPad يُثبَّت كتطبيق ويب، وليس كملف APK.", "التثبيت حسب الجهاز", "تثبيت التطبيق", "التثبيت من Safari", "ثبّت تطبيق الويب مجاناً دون استخدام متجر التطبيقات.", "مشاركة التطبيق", "العنوان الرسمي:", "تم نسخ الرابط!", "تعذّر نسخ الرابط. استخدم العنوان الرسمي أدناه."],
  ru: ["Выбрать язык", "Установить приложение STUDIOSB6L", "Международная платформа музыки, артистов, групп, концертов и профессиональных возможностей на вашем устройстве.", "Установить STUDIOSB6L на Android", "Откройте эту страницу в Google Chrome. В меню ⋮ выберите «Добавить на главный экран», затем «Установить», если этот вариант доступен. Если вы в браузере Facebook, сначала откройте страницу в Chrome.", "iPhone и iPad", "Откройте страницу в Safari. Нажмите «Поделиться» (при необходимости сначала откройте меню страницы), затем выберите «На экран “Домой”». Включите «Открывать как веб-приложение», если этот вариант есть, и нажмите «Добавить».", "Открыть STUDIOSB6L", "На iPhone и iPad устанавливается веб-приложение, а не файл APK.", "Установка по устройству", "Установить приложение", "Установить через Safari", "Бесплатная установка веб-приложения без магазина приложений.", "Поделиться приложением", "Официальный адрес:", "Ссылка скопирована!", "Не удалось скопировать ссылку. Используйте официальный адрес ниже."],
  uk: ["Вибрати мову", "Встановити застосунок STUDIOSB6L", "Міжнародна платформа музики, артистів, гуртів, концертів і професійних можливостей на вашому пристрої.", "Встановити STUDIOSB6L на Android", "Відкрийте цю сторінку в Google Chrome. У меню ⋮ виберіть «Додати на головний екран», а потім «Встановити», якщо ця опція доступна. Якщо сторінка відкрита в браузері Facebook, спочатку відкрийте її в Chrome.", "iPhone та iPad", "Відкрийте сторінку в Safari. Натисніть «Поділитися» (за потреби спочатку відкрийте меню сторінки), потім виберіть «На початковий екран». Увімкніть «Відкривати як вебзастосунок», якщо опція доступна, і натисніть «Додати».", "Відкрити STUDIOSB6L", "На iPhone та iPad встановлюється вебзастосунок, а не файл APK.", "Встановлення за пристроєм", "Встановити застосунок", "Встановити через Safari", "Встановіть вебзастосунок безплатно, без магазину застосунків.", "Поділитися застосунком", "Офіційна адреса:", "Посилання скопійовано!", "Не вдалося скопіювати посилання. Скористайтеся офіційною адресою нижче."],
 };
 const fields=['language','title','intro','androidInstall','androidHelp','ios','iosHelp','open','iosNote','devices','install','safari','free','share','address','copied','copyError'];
 const by=id=>document.getElementById(id);
 const normalize=value=>String(value||'').toLowerCase().split(/[-_]/)[0];
 const valid=value=>Object.hasOwn(copy,normalize(value))?normalize(value):'';
 const href=new URL(location.href);
 let saved='', promptEvent=null, current, status='';
 try { saved=localStorage.getItem('b6l-language-manual'); } catch {}
 function render(lang){
  current=Object.fromEntries(fields.map((key,i)=>[key,copy[lang][i]]));
  document.documentElement.lang=lang==='zh'?'zh-Hans':lang;
  document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.title=current.title;
  document.querySelector('meta[name="description"]').content=current.title;
  by('language').value=lang;
  for(const el of document.querySelectorAll('[data-install-copy]')){
   el.textContent=current[el.dataset.installCopy];
  }
  by('device-guide').setAttribute('aria-label',current.devices);
  const home=new URL('/',location.origin);home.searchParams.set('lang',lang);by('home-link').href=home.href;
  by('share-status').textContent=status?current[status]:'';
 }
 render(valid(href.searchParams.get('lang'))||valid(saved)||'pt');
 by('language').addEventListener('change',event=>{
  const lang=valid(event.currentTarget.value);
  if(!lang)return;
  href.searchParams.set('lang',lang);
  history.replaceState(history.state,'',href);
  try { localStorage.setItem('b6l-language-manual',lang); } catch {}
  render(lang);
 });
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
 addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  promptEvent=event;
  by('installBtn').dataset.ready='true';
 });
 by('installBtn').onclick=async()=>{
  if(promptEvent){
   const pending=promptEvent;
   promptEvent=null;
   delete by('installBtn').dataset.ready;
   try { await pending.prompt(); await pending.userChoice; return; } catch {}
  }
  by('androidHelp').scrollIntoView({behavior:'smooth',block:'center'});
  by('androidHelp').focus({preventScroll:true});
 };
 by('android-shortcut').onclick=event=>{event.preventDefault();by('installBtn').click();};
 by('share').onclick=async()=>{
  const lang=valid(document.documentElement.lang);
  const shareURL=new URL('/instalar.html',location.origin);
  shareURL.searchParams.set('lang',lang);
  const data={title:'STUDIOSB6L',text:current.title,url:shareURL.href};
  if(typeof navigator.share==='function'){
   try { await navigator.share(data); return; } catch (err) { if(err.name==='AbortError')return; }
  }
  try { await navigator.clipboard.writeText(data.url); status='copied'; }
  catch { status='copyError'; }
  by('share-status').textContent=current[status];
 };
})();
