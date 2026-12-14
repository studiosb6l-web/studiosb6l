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
 const foot=make('div','b6l-support-footer'), human=make('a','b6l-support-human'), signIn=make('a','b6l-support-signin');
 foot.append(human,signIn);body.append(log);pop.classList.add('b6l-support-gate');pop.append(header,lang,body,foot);
 const toggle=button('','b6l-support-toggle');toggle.setAttribute('aria-controls',pop.id);toggle.setAttribute('aria-expanded','false');
 const perch=make('div','b6l-support-perch');perch.append(makeSupportRobot());
 const bye=make('span','b6l-support-bye');bye.hidden=true;bye.setAttribute('role','status');
 host.append(perch,bye,pop,toggle);
 let override='', timer=0, typing=0, renderedLanguage='', t, hello='';
 const defaultLang=()=>safeLang(document.querySelector('#language')?.value||document.documentElement.lang||new URLSearchParams(location.search).get('lang')||'en');
 const resolveLang=()=>{const code=override||defaultLang();return Object.hasOwn(supportCopy,code)?code:'en';};
 function render(){
   const code=resolveLang();t=supportCopy[code];renderedLanguage=code;
   host.lang=code;pop.dir=code==='ar'?'rtl':'ltr';
   lang.value=host.lang;lang.setAttribute('aria-label',t.language);
   label(toggle,t.title);label(heading,t.title);close.setAttribute('aria-label',t.close);
   const gate={
     en:['Hi! Any questions? Create a free VISITOR account and talk to us.','Open private support','Sign in'],
     pt:['Olá! Tens dúvidas? Cria uma conta Visitor gratuita e fala connosco.','Abrir suporte privado','Entrar'],
     es:['¡Hola! ¿Tienes dudas? Crea una cuenta VISITOR gratuita y habla con nosotros.','Abrir soporte privado','Entrar'],
     fr:['Bonjour ! Des questions ? Créez un compte VISITOR gratuit et contactez-nous.','Ouvrir l’assistance privée','Se connecter'],
     de:['Hallo! Fragen? Erstelle ein kostenloses VISITOR-Konto und sprich mit uns.','Privaten Support öffnen','Anmelden'],
     ja:['こんにちは！ご質問はありますか？無料のVISITORアカウントを作成してご相談ください。','非公開サポートを開く','ログイン'],
     zh:['你好！有疑问吗？创建免费的 VISITOR 账户与我们交流。','打开私密支持','登录'],
     ar:['مرحبًا! هل لديك أسئلة؟ أنشئ حساب VISITOR مجانيًا وتحدث معنا.','فتح الدعم الخاص','تسجيل الدخول'],
     ru:['Здравствуйте! Есть вопросы? Создайте бесплатную учётную запись VISITOR и свяжитесь с нами.','Открыть закрытую поддержку','Войти'],
     uk:['Вітаємо! Маєте запитання? Створіть безкоштовний обліковий запис VISITOR і зв’яжіться з нами.','Відкрити приватну підтримку','Увійти']
   };
   const [message,cta,login]=gate[code];
   hello=message;const link=new URL(help);link.searchParams.set('lang',code);human.href=link.href;label(human,cta);
   signIn.href=new URL('/conta/',origin).href;label(signIn,login);
   drawHello(!pop.hidden);
 }
 function drawHello(animate){
   clearTimeout(typing);
   const bubble=make('div','b6l-support-bubble b6l-support-hello');
   bubble.append(label(make('p','b6l-support-sr'),hello));
   const visible=make('p');visible.setAttribute('aria-hidden','true');bubble.append(visible);
   log.replaceChildren(bubble);
   if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){visible.textContent=hello;return;}
   const glyphs=Array.from(hello);let count=0;
   function step(){visible.textContent=glyphs.slice(0,count).join('');if(count<glyphs.length){count+=2;typing=setTimeout(step,26);}}
   step();
 }
 function open(){
   clearTimeout(timer);bye.hidden=true;host.classList.remove('support-chat-goodbye');
   host.classList.add('support-chat-open');pop.hidden=false;drawHello(true);toggle.setAttribute('aria-expanded','true');body.scrollTop=0;pop.focus({preventScroll:true});
   if(getComputedStyle(host).position!=='fixed')pop.scrollIntoView({block:'nearest'});
 }
 function shut(){
   if(pop.hidden)return;
   clearTimeout(typing);
   pop.hidden=true;toggle.setAttribute('aria-expanded','false');host.classList.remove('support-chat-open');host.classList.add('support-chat-goodbye');
   label(bye,t.bye);bye.hidden=false;toggle.focus({preventScroll:true});
   const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?1700:1150;
   timer=setTimeout(()=>{bye.hidden=true;host.classList.remove('support-chat-goodbye');},delay);
 }
 toggle.addEventListener('click',()=>pop.hidden?open():shut());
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
