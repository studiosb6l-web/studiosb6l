(() => {
 'use strict';
 const texts={
 es:['Ocho gráficos para entender lo que escuchas','Forma de onda','Guía de escucha','Nivel sonoro','Espectro de frecuencias','Espectrograma','Dinámica','Balance estéreo','Pulsación','Explorar el Raio-X','Elige una obra','Escuchar con análisis','Volver al inicio'],
 pt:['Oito gráficos para perceberes o que ouves','Forma de onda','Guia de escuta','Nível sonoro','Espectro de frequências','Espectrograma','Dinâmica','Balanço estéreo','Pulsação','Explorar o Raio-X','Escolhe uma obra','Ouvir com análise','Voltar à página principal'],
 en:['Eight charts to explore what you hear','Waveform','Listening guide','Sound level','Frequency spectrum','Spectrogram','Dynamics','Stereo balance','Pulse','Explore Raio-X','Choose a work','Listen with analysis','Back to homepage'],
 fr:['Huit graphiques pour comprendre ce que vous écoutez','Forme d’onde','Guide d’écoute','Niveau sonore','Spectre de fréquences','Spectrogramme','Dynamique','Balance stéréo','Pulsation','Explorer Raio-X','Choisir une œuvre','Écouter avec analyse','Retour à l’accueil'],
 de:['Acht Grafiken für einen Blick in die Musik','Wellenform','Hörleitfaden','Schallpegel','Frequenzspektrum','Spektrogramm','Dynamik','Stereobalance','Puls','Raio-X entdecken','Ein Werk auswählen','Mit Analyse anhören','Zur Startseite'],
 ja:['聴いている音楽がわかる8つのグラフ','波形','リスニングガイド','音量レベル','周波数スペクトル','スペクトログラム','ダイナミクス','ステレオバランス','拍の動き','Raio-Xを見る','曲を選ぶ','分析を見ながら聴く','トップページへ'],
 zh:['用八种图表看懂你听到的音乐','波形','聆听指南','音频电平','频率谱','时频谱图','动态变化','立体声平衡','节奏脉动','探索 Raio-X','选择作品','边听边看分析','返回首页'],
 ar:['ثمانية رسوم لفهم ما تسمعه','شكل الموجة','دليل الاستماع','مستوى الصوت','طيف الترددات','المخطط الطيفي','الديناميكيات','توازن الستيريو','النبض الإيقاعي','استكشف Raio-X','اختر عملاً','استمع مع التحليل','العودة إلى الرئيسية'],
 ru:['Восемь графиков, чтобы понять, что вы слышите','Форма волны','Путеводитель по прослушиванию','Уровень звука','Частотный спектр','Спектрограмма','Динамика','Стереобаланс','Пульсация','Открыть Raio-X','Выберите произведение','Слушать с анализом','На главную'],
 uk:['Вісім графіків, щоб зрозуміти, що ви чуєте','Форма хвилі','Путівник для слухача','Рівень звуку','Частотний спектр','Спектрограма','Динаміка','Стереобаланс','Пульсація','Відкрити Raio-X','Оберіть твір','Слухати з аналізом','На головну']
 };
 const names=['intro','wave','guide','level','spectrum','spectrogram','dynamics','balance','pulse','explore','choose','listen','back'];
 const root=document.querySelector('[data-rx-localize]');
 if(!root)return;
 function paint(){
  const supported=value=>{
   const base=typeof value==='string'?value.toLowerCase().split('-')[0]:'';
   return Object.hasOwn(texts,base)?base:null;
  };
  let saved=null;
  if(root.dataset.rxCatalog){try{saved=supported(localStorage.getItem('b6l-language-manual'));}catch{}}
  const lang=(root.dataset.rxCatalog
   ? supported(new URLSearchParams(location.search).get('lang'))||saved
   : supported(document.documentElement.lang))||'en';
  if(root.dataset.rxCatalog){ document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr'; }
  root.dir=lang==='ar'?'rtl':'ltr';
  for(const node of root.querySelectorAll('[data-rx-copy]')){
   const i=names.indexOf(node.dataset.rxCopy);if(i>=0)node.textContent=texts[lang][i];
  }
  for(const a of root.querySelectorAll('[data-rx-explore]'))a.href='/raio-x/?lang='+lang;
  if(root.dataset.rxCatalog){
   for(const a of root.querySelectorAll('.rx-home-grid a')){
    const url=new URL(a.href,location.href);
    url.searchParams.set('lang',lang);
    a.href=url.pathname+url.search+url.hash;
   }
  }
  for(const a of root.querySelectorAll('[data-rx-back]'))a.href='/?lang='+lang+'#b6l-listening-lab';
 }
 paint();
 if(!root.dataset.rxCatalog)new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
