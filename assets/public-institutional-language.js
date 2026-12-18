/* Shared language shell for public help page and the old playlist permalink. */
(() => {
  'use strict';
  const languages = {pt:'Português', en:'English', es:'Español', fr:'Français', de:'Deutsch',
    ja:'日本語', zh:'简体中文', ar:'العربية', ru:'Русский', uk:'Українська'};
  const page = document.body.dataset.publicInstitution;
  const url = new URL(location.href);
  const locale = value => {
    const key = String(value || '').toLowerCase().split(/[-_]/)[0];
    return Object.hasOwn(languages, key) ? key : null;
  };
  let saved;
  try { saved = localStorage.getItem('b6l-language-manual') || localStorage.getItem('b6l-language'); } catch {}
  const lang = locale(url.searchParams.get('lang')) || locale(saved) || 'pt';
  if (page === 'sets') {
    url.pathname = '/catalogue.html';
    url.searchParams.set('lang', lang);
    if (!url.hash) url.hash = 'catalogue';
    location.replace(url.href);
    return;
  }
  const copy = {
    pt:[
      'Centro de ajuda','Consulta respostas rápidas, abre um pedido privado e acompanha a conversa com o suporte.','Abrir centro de ajuda','Não consegues entrar? Contacta','Nunca envies palavras-passe, códigos de acesso ou dados de cartão.','A minha conta','Contactar o suporte'
    ],
    en:[
      'Help centre','Find quick answers, open a private support request and follow the conversation with support.','Open the help centre','Can’t sign in? Contact','Never send passwords, access codes or card details.','My account','Contact support'
    ],
    es:[
      'Centro de ayuda','Consulta respuestas rápidas, abre una solicitud privada y sigue la conversación con soporte.','Abrir el centro de ayuda','¿No puedes iniciar sesión? Escribe a','Nunca envíes contraseñas, códigos de acceso ni datos de tarjeta.','Mi cuenta','Contactar con soporte'
    ],
    fr:[
      'Centre d’aide','Trouvez des réponses rapides, ouvrez une demande privée et suivez vos échanges avec l’assistance.','Ouvrir le centre d’aide','Vous n’arrivez pas à vous connecter ? Écrivez à','N’envoyez jamais de mots de passe, de codes d’accès ni de coordonnées de carte bancaire.','Mon compte','Contacter l’assistance'
    ],
    de:[
      'Hilfezentrum','Finde schnelle Antworten, eröffne eine private Anfrage und verfolge den Austausch mit dem Support.','Hilfezentrum öffnen','Anmeldung nicht möglich? Schreib an','Sende niemals Passwörter, Zugangscodes oder Kartendaten.','Mein Konto','Support kontaktieren'
    ],
    ja:[
      'ヘルプセンター','よくある質問への回答を確認し、非公開のサポート依頼を作成して、やり取りを確認できます。','ヘルプセンターを開く','ログインできない場合はこちらにご連絡ください：','パスワード、アクセスコード、カード情報は絶対に送信しないでください。','マイアカウント','サポートに問い合わせる'
    ],
    zh:[
      '帮助中心','查看常见问题的简明答复，提交私密支持请求，并跟进与客服的沟通。','打开帮助中心','无法登录？请联系','切勿发送密码、访问验证码或银行卡信息。','我的账户','联系支持'
    ],
    ar:[
      'مركز المساعدة','اطّلع على الإجابات السريعة، وافتح طلبًا خاصًا، وتابع محادثتك مع فريق الدعم.','فتح مركز المساعدة','هل يتعذّر تسجيل الدخول؟ راسل','لا ترسل مطلقًا كلمات المرور أو رموز الدخول أو بيانات البطاقة.','حسابي','التواصل مع الدعم'
    ],
    ru:[
      'Центр поддержки','Найдите быстрые ответы, создайте приватный запрос и следите за перепиской со службой поддержки.','Открыть центр поддержки','Не удаётся войти? Напишите на','Никогда не отправляйте пароли, коды доступа или данные карты.','Мой аккаунт','Связаться с поддержкой'
    ],
    uk:[
      'Центр підтримки','Знайдіть швидкі відповіді, відкрийте приватний запит і стежте за листуванням зі службою підтримки.','Відкрити центр підтримки','Не вдається увійти? Напишіть на','Ніколи не надсилайте паролі, коди доступу або дані картки.','Мій обліковий запис','Зв’язатися з підтримкою'
    ]
  };
  if (page !== 'help') return;
  const t = copy[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t[0] + ' | STUDIOSB6L';
  const description = document.querySelector('meta[name=description]');
  if (description) description.content = t[1];
  for (const node of document.querySelectorAll('[data-public-copy]')) {
    node.textContent = t[Number(node.dataset.publicCopy)];
  }
  for (const anchor of document.querySelectorAll('a[data-public-link]')) {
    const target = new URL(anchor.href);
    target.searchParams.set('lang', lang);
    if (target.origin === url.origin && url.searchParams.get('view') === 'mobile') target.searchParams.set('view', 'mobile');
    anchor.href = target.href;
  }
  const picker = document.getElementById('language');
  for (const [code, label] of Object.entries(languages)) {
    const option = document.createElement('option');
    option.value = code;
    option.lang = code === 'zh' ? 'zh-Hans' : code;
    option.textContent = label;
    picker.append(option);
  }
  picker.value = lang;
  picker.hidden = false;
  picker.addEventListener('change', () => {
    if (!Object.hasOwn(languages, picker.value)) return;
    try { for (const key of ['b6l-language-manual','b6l-language','b6l-lang']) localStorage.setItem(key, picker.value); } catch {}
    url.searchParams.set('lang', picker.value);
    location.assign(url.href);
  });
})();
