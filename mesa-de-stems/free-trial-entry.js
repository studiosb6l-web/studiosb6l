(() => {
 const link=document.getElementById('mesa-free-trial'), note=document.getElementById('mesa-free-trial-note');
 if(!link||!note)return;
 const labels={
  pt:['Experimentar grátis com conta VISITOR','Pré-escuta: um teste por conta confirmada, até 5 minutos e 50 MB. Sem cartão nem download.'],
  en:['Try free with a VISITOR account','Preview: one trial per verified account, up to 5 minutes and 50 MB. No card or download.'],
  es:['Probar gratis con una cuenta VISITOR','Escucha previa: una prueba por cuenta confirmada, hasta 5 minutos y 50 MB. Sin tarjeta ni descarga.'],
  fr:['Essayer gratuitement avec un compte VISITOR','Préécoute : un essai par compte vérifié, jusqu’à 5 minutes et 50 Mo. Sans carte ni téléchargement.'],
  de:['Mit einem VISITOR-Konto kostenlos testen','Vorhören: ein Test pro bestätigtem Konto, bis zu 5 Minuten und 50 MB. Keine Karte, kein Download.'],
  ja:['VISITORアカウントで無料体験','試聴は確認済みアカウントにつき1回、5分・50 MBまで。カード不要、ダウンロード不可。'],
  zh:['使用 VISITOR 账户免费试用','每个已验证的账户可试听一次，最长5分钟、最大50 MB。无需银行卡，不提供下载。'],
  ar:['جرّب مجانًا بحساب VISITOR','استماع تجريبي واحد لكل حساب موثّق، حتى 5 دقائق و50 ميغابايت. دون بطاقة أو تنزيل.'],
  ru:['Попробовать бесплатно с аккаунтом VISITOR','Предпрослушивание: одна проба на подтверждённый аккаунт, до 5 минут и 50 МБ. Без карты и скачивания.'],
  uk:['Спробувати безкоштовно з обліковим записом VISITOR','Передпрослуховування: одна спроба на підтверджений обліковий запис, до 5 хвилин і 50 МБ. Без картки й завантаження.']
 };
 const chooser=document.getElementById('landingLanguage');
 const render=()=>{
  const [label,details]=labels[chooser?.value]||labels.en;
  link.textContent=label;
  note.textContent=' '+details;
 };
 render();
 chooser?.addEventListener('change',render);
 fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/stems/local-trial/availability',{
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'
 }).then(r=>r.ok?r.json():null).then(info=>{
  if(info?.available===true){link.hidden=false;note.hidden=false;}
 }).catch(()=>{});
})();
