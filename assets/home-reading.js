(()=>{'use strict';
const text={
 en:['Listen','Operas, psalms and original music','Find work','Auditions and verified opportunities'],
 pt:['Ouvir','Óperas, salmos e música original','Encontrar trabalho','Audições e oportunidades verificadas'],
 es:['Escuchar','Óperas, salmos y música original','Encontrar trabajo','Audiciones y oportunidades verificadas'],
 fr:['Écouter','Opéras, psaumes et musique originale','Trouver du travail','Auditions et offres vérifiées'],
 de:['Anhören','Opern, Psalmen und eigene Musik','Arbeit finden','Vorsingen und geprüfte Angebote'],
 ja:['聴く','オペラ、詩篇、オリジナル音楽','仕事を探す','オーディションと確認済みの募集'],
 zh:['聆听','歌剧、诗篇与原创音乐','寻找工作','试镜与已核实的机会'],
 ar:['استمع','أوبرا ومزامير وموسيقى أصلية','ابحث عن عمل','تجارب أداء وفرص موثّقة'],
 ru:['Слушать','Оперы, псалмы и авторская музыка','Найти работу','Прослушивания и проверенные вакансии'],
 uk:['Слухати','Опери, псалми й авторська музика','Знайти роботу','Прослуховування й перевірені вакансії']
};
const path=document.querySelector('[data-home-paths]');
if(!path)return;
const nodes=[...path.querySelectorAll('[data-home-copy]')];
const render=()=>{
 const lang=(document.documentElement.lang||'en').split('-')[0];
 const labels=Object.hasOwn(text,lang)?text[lang]:text.en;
 nodes.forEach((node,i)=>{node.textContent=labels[i];});
};
render();
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();

// Same navigation cue on every page using this shared shell.
(() => {
  if (document.querySelector('[data-b6l-entry-style]')) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/platform-entry-cues.css?v=1';
  css.setAttribute('data-b6l-entry-style','');
  const js = document.createElement('script');
  js.src = '/assets/platform-entry-cues.js?v=1';
  document.head.append(css, js);
})();
