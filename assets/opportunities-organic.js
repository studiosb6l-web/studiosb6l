(()=>{
'use strict';
const text={
 pt:['Criar conta VISITOR gratuita','Partilhar oportunidades','Ligação pública para copiar','Ligação copiada.'],
 en:['Create a free VISITOR account','Share opportunities','Public link to copy','Link copied.'],
 es:['Crear cuenta VISITOR gratuita','Compartir oportunidades','Enlace público para copiar','Enlace copiado.'],
 fr:['Créer un compte VISITOR gratuit','Partager les opportunités','Lien public à copier','Lien copié.'],
 de:['Kostenloses VISITOR-Konto erstellen','Chancen teilen','Öffentlicher Link zum Kopieren','Link kopiert.'],
 ja:['無料のVISITORアカウントを作成','募集情報を共有','コピー用の公開リンク','リンクをコピーしました。'],
 zh:['创建免费 VISITOR 账户','分享机会','可复制的公开链接','链接已复制。'],
 ar:['أنشئ حساب VISITOR مجانًا','مشاركة الفرص','رابط عام للنسخ','تم نسخ الرابط.'],
 ru:['Создать бесплатный аккаунт VISITOR','Поделиться возможностями','Публичная ссылка для копирования','Ссылка скопирована.'],
 uk:['Створити безкоштовний акаунт VISITOR','Поділитися можливостями','Публічне посилання для копіювання','Посилання скопійовано.']
};
const byId=id=>document.getElementById('opportunities-'+id);
const visitor=byId('visitor'),share=byId('share'),label=byId('share-fallback'),field=byId('share-url'),status=byId('share-status');
const url='https://www.studiosb6l.com/oportunidades/';
let saved;try{saved=localStorage.getItem('b6l-language-manual');}catch{}
// Return a constant, never a value taken from the URL or page DOM.
function publicLocale(value){
 switch(value){
 case 'pt':return 'pt'; case 'en':return 'en'; case 'es':return 'es';
 case 'fr':return 'fr'; case 'de':return 'de'; case 'ja':return 'ja';
 case 'zh':return 'zh'; case 'ar':return 'ar'; case 'ru':return 'ru'; case 'uk':return 'uk';
 default:return null;
 }
}
const lang=publicLocale(new URLSearchParams(location.search).get('lang'))||publicLocale(saved)||publicLocale(document.documentElement.lang)||'pt';
const words=text[lang];
visitor.href='/conta/?tipo=visitor&lang='+lang+'#registration-panel';
visitor.textContent=words[0];share.textContent=words[1];label.querySelector('span').textContent=words[2];field.value=url;share.hidden=false;
share.addEventListener('click',async ()=>{
 status.textContent='';
 if(typeof navigator.share==='function'){
  try{await navigator.share({title:'STUDIOSB6L',url});return;}catch(e){if(e?.name==='AbortError')return;}
 }
 try{await navigator.clipboard.writeText(url);label.hidden=true;status.textContent=words[3];}
 catch{label.hidden=false;field.focus();field.select();}
});
})();
