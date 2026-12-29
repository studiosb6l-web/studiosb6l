import {makeSupportRobot} from './support-robot.mjs';
import {supportCopy} from './support-chat-copy.mjs';

const origin='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const help=new URL('/ajuda/',origin);
const host=document.querySelector('[data-support-chat]');
const make=(tag,cls)=>Object.assign(document.createElement(tag),cls?{className:cls}:{});
const label=(el,s)=>(el.textContent=s,el);
const button=(s,cls)=>Object.assign(label(make('button',cls),s),{type:'button'});
const languageNames={en:'English',pt:'Português',es:'Español',fr:'Français',de:'Deutsch',ja:'日本語',zh:'简体中文',ar:'العربية',ru:'Русский',uk:'Українська'};
const safeLang=s=>String(s||'').toLowerCase().split('-')[0];
if(host){
 const fallback=host.querySelector('a');
 const countUnresolvedOnly=host.hasAttribute('data-count-unresolved-only');
 // The main site keeps its wide layout on phones. Size this control in
 // visual pixels without replacing that layout or intercepting pinch zoom.
 const vv=window.visualViewport;
 const footerDetails=['b6l-commercial-rights-notice','b6l-private-footer','b6l-registration-strip','rights-register']
   .map(id=>document.getElementById(id)).filter(Boolean);
 let pendingFit=0;
 function fitToScreen(){
   pendingFit=0;
   const desktopPhone=!!vv&&document.documentElement.hasAttribute('data-b6l-phone-desktop-view');
   const scale=desktopPhone?vv.scale:1;
   if(!Number.isFinite(scale)||scale<0.1)return;
   const offset=vv?.offsetTop||0;
   const height=vv?.height||window.innerHeight;
   const edge=offset+height;
   if(desktopPhone){
     host.style.setProperty('--chat-inverse-zoom',String(1/scale));
     host.style.setProperty('--chat-left',((vv.offsetLeft||0)+16/scale)+'px');
     host.style.setProperty('--chat-bottom',(Math.max(0,document.documentElement.clientHeight-edge)+16/scale)+'px');
     host.style.setProperty('--chat-visual-width',(vv.width*scale)+'px');
     host.style.setProperty('--chat-visual-height',(height*scale)+'px');
   }
   const visibleFooter=footerDetails.map(node=>node.getBoundingClientRect())
     .filter(rect=>rect.width>0&&rect.top<edge&&rect.bottom>offset);
   const closest=Math.min(edge,...visibleFooter.map(rect=>rect.top));
   const lift=visibleFooter.length?Math.max(0,edge-closest+8/scale):0;
   host.style.setProperty('--chat-footer-lift',lift+'px');
   host.style.setProperty('--chat-footer-lift-visual',lift*scale+'px');
   // If the legal area fills the viewport, leave it readable and use the
   // page's regular help link; never cover it with a closed launcher.
   host.classList.toggle('b6l-support-out-of-room',lift>0&&(closest-offset)*scale<146);
 }
 function queueFit(){if(!pendingFit)pendingFit=requestAnimationFrame(fitToScreen);}
 vv?.addEventListener('resize',queueFit,{passive:true});
 vv?.addEventListener('scroll',queueFit,{passive:true});
 addEventListener('scroll',queueFit,{passive:true});
 addEventListener('resize',queueFit,{passive:true});
 addEventListener('pageshow',queueFit);
 if(typeof ResizeObserver==='function'&&footerDetails.length){
   const reflow=new ResizeObserver(queueFit);
   reflow.observe(document.body);
   footerDetails.forEach(node=>reflow.observe(node));
 }
 fitToScreen();
 const pop=make('section','b6l-support-panel');
 pop.id='b6l-support-panel'; pop.tabIndex=-1;pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-labelledby','b6l-support-heading');
 const header=make('header','b6l-support-header'), heading=make('h2'),close=button('×','b6l-support-close');
 heading.id='b6l-support-heading';header.append(heading,close);
 const lang=make('select','b6l-support-language');
 for(const [code,name] of Object.entries(languageNames)){const opt=label(make('option'),name);opt.value=code;lang.append(opt)}
 const body=make('div','b6l-support-body'), log=make('div','b6l-support-messages');
 log.setAttribute('role','log'); log.setAttribute('aria-live','polite');log.setAttribute('aria-relevant','additions text');
 const foot=make('div','b6l-support-footer'), human=make('a','b6l-support-human');
 foot.hidden=true;foot.append(human);body.append(log);pop.append(header,lang,body,foot);
 const toggle=button('','b6l-support-toggle');toggle.setAttribute('aria-controls',pop.id);toggle.setAttribute('aria-expanded','false');
 const perch=make('div','b6l-support-perch');perch.append(makeSupportRobot());
 const bye=make('span','b6l-support-bye');bye.hidden=true;bye.setAttribute('role','status');
 host.append(perch,bye,pop,toggle);
 let override='', timer=0, renderedLanguage='', t, hints;
 let attempts=0;
 const secondTry={pt:'Vamos tentar mais uma vez. Reformula a pergunta ou escolhe outro tema.',en:'Let’s try once more. Rephrase your question or choose another topic.',es:'Probemos una vez más. Reformula tu pregunta o elige otro tema.',fr:'Réessayons. Reformulez votre question ou choisissez un autre sujet.',de:'Versuchen wir es noch einmal. Formuliere deine Frage anders oder wähle ein Thema.',ja:'もう一度試しましょう。質問を言い換えるか、別の項目を選んでください。',zh:'再试一次。请换一种问法或选择其他主题。',ar:'لنجرب مرة أخرى. أعد صياغة السؤال أو اختر موضوعًا آخر.',ru:'Попробуем ещё раз. Переформулируйте вопрос или выберите другую тему.',uk:'Спробуймо ще раз. Перефразуйте запитання або виберіть іншу тему.'};
 const defaultLang=()=>safeLang(document.querySelector('#language')?.value||document.documentElement.lang||new URLSearchParams(location.search).get('lang')||'en');
 const resolveLang=()=>{const code=override||defaultLang();return Object.hasOwn(supportCopy,code)?code:'en';};
 const guidance={
  pt:['Escreve a tua pergunta','Perguntar','Isto não resolveu','Não encontrei uma resposta para esta pergunta. Posso encaminhar-te para a equipa de apoio. Revê e envia o pedido no próximo passo.','Preparar pedido para a equipa','Vê as condições de inscrição na página da conta e os preços na página dos planos. Criar uma conta não inicia uma subscrição.','A página da Mesa mostra as opções disponíveis e os limites de cada acesso.','Abrir página da conta','Abrir página da Mesa'],
  en:['Type your question','Ask','This didn’t help','I couldn’t find an answer. I can guide you to the support team. Review and send your request in the next step.','Prepare a request for the team','Check the account page for current registration terms and the plans page for prices. Creating an account does not start a subscription.','The Stems Desk page shows current access options and limits.','Open the account page','Open the Stems Desk page'],
  es:['Escribe tu pregunta','Preguntar','No me sirvió','No he encontrado una respuesta. Puedo dirigirte al equipo de soporte. Revisa y envía la solicitud en el siguiente paso.','Preparar solicitud','Consulta la página de tu cuenta para ver las condiciones del registro y la página de planes para ver los precios. Crear una cuenta no inicia una suscripción.','La página de la Mesa muestra las opciones y los límites de acceso disponibles.','Abrir la página de la cuenta','Abrir la página de la Mesa'],
  fr:['Posez votre question','Demander','Cela ne m’a pas aidé','Je n’ai pas trouvé de réponse. Je peux vous orienter vers l’assistance. Vérifiez et envoyez votre demande à l’étape suivante.','Préparer une demande','Consultez la page de votre compte pour les conditions d’inscription et la page des formules pour les tarifs. Créer un compte ne déclenche pas d’abonnement.','La page de la table de stems présente les conditions et limites d’accès.','Ouvrir la page du compte','Ouvrir la table de stems'],
  de:['Frage eingeben','Fragen','Das hat nicht geholfen','Ich habe keine Antwort gefunden. Im nächsten Schritt kannst du deine Anfrage an den Support prüfen und senden.','Anfrage vorbereiten','Die Kontoseite zeigt die Anmeldebedingungen, die Tarifseite die Preise. Ein Konto startet kein Abonnement.','Die Seite des Stems-Studios zeigt die aktuellen Zugänge und Limits.','Zur Kontoseite','Zum Stems-Studio'],
  ja:['質問を入力','質問する','解決しなかった','回答が見つかりませんでした。次の画面で内容を確認してサポートに送信できます。','問い合わせを作成','登録条件はアカウントページ、料金はプランページで確認してください。アカウント作成だけで契約は始まりません。','ステム分離ページで利用条件と上限を確認できます。','アカウントページ','ステム分離ページ'],
  zh:['输入你的问题','提问','没有解决','我没有找到答案。你可以在下一步检查并发送申请给人工支持。','准备人工支持申请','请在账户页面查看注册条件，并在套餐页面查看价格。创建账户不会自动订阅。','分轨工作台页面显示当前的使用条件和限制。','打开账户页面','打开分轨工作台'],
  ar:['اكتب سؤالك','اسأل','لم يُحلّ الأمر','لم أجد إجابة. يمكنك مراجعة طلبك وإرساله إلى فريق الدعم في الخطوة التالية.','إعداد طلب للدعم','راجع صفحة الحساب لشروط التسجيل وصفحة الخطط للأسعار. إنشاء حساب لا يبدأ اشتراكًا.','تعرض صفحة أداة فصل المسارات خيارات الوصول وحدودها.','فتح صفحة الحساب','فتح أداة فصل المسارات'],
  ru:['Напишите свой вопрос','Спросить','Это не помогло','Я не нашёл ответа. На следующем шаге можно проверить и отправить запрос в службу поддержки.','Подготовить запрос','Условия регистрации указаны в аккаунте, цены — на странице тарифов. Создание аккаунта не оформляет подписку.','Текущие условия и ограничения указаны на странице панели стемов.','Открыть страницу аккаунта','Открыть панель стемов'],
  uk:['Напишіть своє запитання','Запитати','Це не допомогло','Відповіді не знайдено. На наступному кроці можна перевірити й надіслати запит команді підтримки.','Підготувати запит','Умови реєстрації є на сторінці облікового запису, ціни — на сторінці тарифів. Створення облікового запису не оформлює підписку.','Поточні умови й обмеження є на сторінці панелі стемів.','Відкрити сторінку облікового запису','Відкрити панель стемів']
 };
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{Mark}+/gu,'');
 const keyMap=[
  ['refund',/reembolso|refund|rembourse|ruckerstatt/],['receipt',/fatura|factura|recibo|invoice|receipt|facture|rechnung/],
  ['paid-access',/(?:paguei|i paid|he pagado|j.ai paye).{0,80}(?:acesso|access|acceso)/],
  ['stems',/\bmesa\b|\bstems?\b|ステム|分轨|стем/],['raio-x',/raio[ -]?x|analis|analy/],
  ['label',/\blabel\b|microfone|microphone|microfono|gravacao/],['download',/descarreg|download|descarg|telecharg/],
  ['plans',/regist|registro|inscri|taxa|cuota|fee|preco|price|tarif|plano|subscription|subscri/],
  ['account',/senha|palavra.passe|password|contrasena|mot de passe|login|entrar|sign in/],['profile',/perfil|profile|profil/]
 ];
 function addBubble(message){
  const bubble=make('div','b6l-support-bubble');
  bubble.append(label(make('p'),message));log.append(bubble);
  return bubble;
 }
 function showTopics(message=t.greeting){
  foot.hidden=true;log.replaceChildren();addBubble(message);
  const form=make('form','b6l-support-question');const field=make('input');
  field.type='search';field.maxLength=240;field.required=true;field.autocomplete='off';
  field.placeholder=hints[0];field.setAttribute('aria-label',hints[0]);
  const ask=button(hints[1],'b6l-support-topic');ask.type='submit';form.append(field,ask);log.append(form);
  form.onsubmit=event=>{
   event.preventDefault();
   const q=normalize(field.value.trim());
   if(!q)return;
   const hit=keyMap.find(([,pattern])=>pattern.test(q))?.[0];
   field.value='';
   if(hit)showAnswer(t.topics.find(item=>item.id===hit));else {attempts++;anotherAttempt();}
  };
  const topics=make('div','b6l-support-topics');topics.setAttribute('aria-label',t.topicsLabel);
  for(const item of t.topics){
   const b=button(item.label,'b6l-support-topic');b.onclick=()=>showAnswer(item);topics.append(b);
  }
  log.append(topics);
 }
 function backButton(){
  const back=button(t.back,'b6l-support-topic');
  back.onclick=()=>{showTopics();log.querySelector('input')?.focus();};log.append(back);
 }
 function anotherAttempt(){
  showTopics(secondTry[renderedLanguage]);
  if(attempts>=2){const askStaff=button(t.human,'b6l-support-topic');askStaff.onclick=escalate;log.append(askStaff);}
 }
 function escalate(){
  log.replaceChildren();addBubble(hints[3]);label(human,hints[4]);foot.hidden=false;
  backButton();human.focus({preventScroll:true});
 }
 function showAnswer(item){
  if(!item){anotherAttempt();return;}
  if(!countUnresolvedOnly)attempts++;
  foot.hidden=true; log.replaceChildren();
  addBubble(item.label);
  const bubble=addBubble(item.id==='plans'?hints[5]:item.id==='stems'?hints[6]:item.answer);
  if(['plans','stems'].includes(item.id)){
   const link=label(make('a','b6l-support-info'),item.id==='plans'?hints[7]:hints[8]);
   link.href=item.id==='plans'?'/conta/':'/mesa-de-stems/';bubble.append(link);
  }
  const unresolved=button(hints[2],'b6l-support-topic');unresolved.onclick=()=>{if(countUnresolvedOnly)attempts++;anotherAttempt();};
  log.append(unresolved);backButton();unresolved.focus({preventScroll:true});
 }
 function render(){
  const code=resolveLang();t=supportCopy[code];hints=guidance[code];renderedLanguage=code;
  host.lang=code;pop.dir=code==='ar'?'rtl':'ltr';
  lang.value=code;lang.setAttribute('aria-label',t.language);
  label(toggle,t.title);label(heading,t.title);close.setAttribute('aria-label',t.close);
  const link=new URL(help);link.searchParams.set('lang',code);human.href=link.href;
  showTopics();
 }
 function open(){
   clearTimeout(timer);bye.hidden=true;host.classList.remove('support-chat-goodbye');
   host.classList.add('support-chat-open');pop.hidden=false;attempts=0;showTopics();toggle.setAttribute('aria-expanded','true');body.scrollTop=0;pop.focus({preventScroll:true});
   if(getComputedStyle(host).position!=='fixed')pop.scrollIntoView({block:'nearest'});
 }
 function shut(){
   if(pop.hidden)return;
   pop.hidden=true;toggle.setAttribute('aria-expanded','false');host.classList.remove('support-chat-open');host.classList.add('support-chat-goodbye');
   label(bye,t.bye);bye.hidden=false;toggle.focus({preventScroll:true});
   const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?1700:1150;
   timer=setTimeout(()=>{bye.hidden=true;host.classList.remove('support-chat-goodbye');},delay);
 }
 toggle.addEventListener('click',()=>pop.hidden?open():shut());
 for(const opener of document.querySelectorAll('[data-open-support-robot]'))opener.addEventListener('click',event=>{event.preventDefault();open();});
 close.addEventListener('click',shut);
 host.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.preventDefault();shut();}});
 lang.addEventListener('change',()=>{override=lang.value;render();});
 function syncLanguage(){if(resolveLang()!==renderedLanguage)render();}
 document.querySelector('#language')?.addEventListener('change',()=>{override='';syncLanguage();});
 new MutationObserver(syncLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 addEventListener('pageshow',syncLanguage);
 render();
 if(fallback)fallback.hidden=true;
}
