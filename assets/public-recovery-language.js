/* Localize the public 404 screen while retaining the original recovery destination. */
(() => {
 const rows = {
  pt:['Recuperar acesso','Vamos recuperar a ligação','Esta página não está disponível. Pode abrir a plataforma principal e continuar a navegar.','Entrar / Criar conta','Procurar / Oferecer','Página principal','Se chegou aqui através de um botão, essa ligação precisa de ser corrigida.','A redirecionar para a página de entrada…','Escolher idioma'],
  en:['Recover access','Let’s get you back on track','This page is unavailable. You can open the main platform and continue browsing.','Sign in / Create an account','Find / Offer','Homepage','If a button brought you here, that link needs to be fixed.','Redirecting to the sign-in page…','Choose language'],
  es:['Recuperar el acceso','Volvamos a la plataforma','Esta página no está disponible. Puedes abrir la plataforma principal y seguir navegando.','Iniciar sesión / Crear cuenta','Buscar / Ofrecer','Página principal','Si has llegado aquí desde un botón, hay que corregir ese enlace.','Redirigiendo a la página de inicio de sesión…','Elegir idioma'],
  fr:['Rétablir l’accès','Revenons à la plateforme','Cette page n’est pas disponible. Vous pouvez ouvrir la plateforme principale et poursuivre votre navigation.','Se connecter / Créer un compte','Rechercher / Proposer','Accueil','Si vous êtes arrivé ici via un bouton, le lien doit être corrigé.','Redirection vers la page de connexion…','Choisir la langue'],
  de:['Zugang wiederherstellen','Zurück zur Plattform','Diese Seite ist nicht verfügbar. Sie können die Hauptplattform öffnen und weiterstöbern.','Anmelden / Konto erstellen','Suchen / Anbieten','Startseite','Wenn Sie über eine Schaltfläche hierher gelangt sind, muss deren Link korrigiert werden.','Weiterleitung zur Anmeldeseite…','Sprache wählen'],
  ja:['アクセスを復旧','プラットフォームに戻る','このページは利用できません。メインのプラットフォームを開いて閲覧を続けられます。','ログイン / アカウント作成','探す / 募集する','ホーム','ボタンからこのページに移動した場合は、リンクの修正が必要です。','ログインページに移動しています…','言語を選択'],
  zh:['恢复访问','返回平台','此页面无法访问。您可以打开主平台继续浏览。','登录 / 创建账户','查找 / 发布','首页','如果您是通过按钮打开此页面的，则需要修正该链接。','正在跳转到登录页…','选择语言'],
  ar:['استعادة الوصول','لنعد إلى المنصة','هذه الصفحة غير متاحة. يمكنك فتح المنصة الرئيسية ومتابعة التصفح.','تسجيل الدخول / إنشاء حساب','البحث / عرض فرصة','الصفحة الرئيسية','إذا وصلت إلى هنا عبر زرّ، فيجب إصلاح الرابط.','جارٍ الانتقال إلى صفحة تسجيل الدخول…','اختر اللغة'],
  ru:['Восстановить доступ','Вернуться на платформу','Эта страница недоступна. Вы можете открыть основную платформу и продолжить просмотр.','Войти / Создать аккаунт','Найти / Предложить','Главная','Если вы попали сюда по кнопке, её ссылку нужно исправить.','Переход на страницу входа…','Выбрать язык'],
  uk:['Відновити доступ','Повернутися на платформу','Ця сторінка недоступна. Ви можете відкрити головну платформу й продовжити перегляд.','Увійти / Створити обліковий запис','Знайти / Запропонувати','Головна','Якщо ви потрапили сюди через кнопку, її посилання потрібно виправити.','Переадресація на сторінку входу…','Обрати мову']
 };
 const names = ['Português','English','Español','Français','Deutsch','日本語','简体中文','العربية','Русский','Українська'];
 const key = 'b6l-language-manual';
 const query = new URLSearchParams(location.search);
 let saved; try { saved = localStorage.getItem(key); } catch {}
 const locale = [query.get('lang'), saved, 'pt'].find(l => Object.hasOwn(rows,l));
 const t = rows[locale];
 const main = document.querySelector('main');
 const status = document.querySelector('#status');
 document.documentElement.lang = locale === 'zh' ? 'zh-Hans' : locale;
 document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
 document.title = 'STUDIOSB6L · ' + t[0];
 for (const [selector,i] of [['h2',1],['main > p:first-of-type',2],['#home',3],['a[href="/rede/"]',4],['a[href="/"]',5],['#status',6]]) {
  const node = document.querySelector(selector);
  if (node) node.textContent = t[i];
 }
 for (const link of main.querySelectorAll('a[href]')) {
  const url = new URL(link.href,location.href);
  if (url.origin === location.origin) { url.searchParams.set('lang',locale); link.href=url.href; }
 }
 const menu = document.createElement('select');
 menu.id = 'recovery-language';
 menu.setAttribute('data-b6l-language','');
 menu.setAttribute('aria-label',t[8]);
 Object.keys(rows).forEach((l,i) => { const option=document.createElement('option'); option.value=l;option.textContent=names[i];menu.append(option); });
 menu.value=locale;
 menu.addEventListener('change',()=>{
  const next=new URL(location.href);
  next.searchParams.set('lang',menu.value);
  try { localStorage.setItem(key,menu.value); } catch {}
  location.assign(next.href);
 });
 main.append(menu);
 if (/^\/(?:login|entrar|register|registar|registro|signup|sign-up|inscricao|inscricoes|dashboard|app|platform|plataforma|user|utilizador|users|perfil|profile)(?:\/|$)/i.test(location.pathname)) {
  status.textContent=t[7];
  const redirect = new URL('/conta/',location.origin);
  redirect.searchParams.set('recover',location.pathname);
  redirect.searchParams.set('lang',locale);
  setTimeout(()=>location.replace(redirect.href),1200);
 }
})();
