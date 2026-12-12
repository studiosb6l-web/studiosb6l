(() => {
 const words={
  en:['What are you looking for?','Find creative work, discover artists or listen to original music.','Search this platform','Find','Explore all sections','AUDITIONS, CASTINGS & JOBS','Find your next opportunity','Verified openings, creative classifieds and featured opportunities in one place.'],
  pt:['O que procuras?','Encontra trabalho, descobre artistas ou ouve música original.','Pesquisa na plataforma','Pesquisar','Explorar todas as áreas','AUDIÇÕES, CASTINGS E EMPREGO','Encontra a tua próxima oportunidade','Ofertas verificadas, classificados e oportunidades em destaque, no mesmo lugar.'],
  es:['¿Qué buscas?','Encuentra trabajo, descubre artistas o escucha música original.','Busca en la plataforma','Buscar','Explorar todas las áreas','AUDICIONES, CASTINGS Y EMPLEO','Encuentra tu próxima oportunidad','Ofertas verificadas, clasificados y oportunidades destacadas en un solo lugar.'],
  fr:['Que recherches-tu ?','Trouve du travail, découvre des artistes ou écoute de la musique originale.','Rechercher sur la plateforme','Rechercher','Explorer toutes les rubriques','AUDITIONS, CASTINGS ET EMPLOIS','Trouve ta prochaine opportunité','Offres vérifiées, petites annonces et opportunités à la une au même endroit.'],
  de:['Was suchst du?','Finde kreative Arbeit, entdecke Künstler oder höre Originalmusik.','Plattform durchsuchen','Suchen','Alle Bereiche entdecken','VORSINGEN, CASTINGS UND JOBS','Finde deine nächste Chance','Geprüfte Angebote, Kleinanzeigen und ausgewählte Möglichkeiten an einem Ort.']
 };
 const shortcuts={"en":["Listen to music","Official recordings and playlists","Browse opportunities","Auditions, castings and jobs","Find artists","Profiles, careers and highlights"],"pt":["Ouvir música","Gravações e playlists oficiais","Consultar oportunidades","Audições, castings e trabalho","Encontrar artistas","Perfis, percursos e destaques"],"es":["Escuchar música","Grabaciones y listas oficiales","Consultar oportunidades","Audiciones, castings y empleo","Encontrar artistas","Perfiles y trayectorias"],"fr":["Écouter de la musique","Enregistrements et playlists officiels","Voir les opportunités","Auditions, castings et emplois","Trouver des artistes","Profils et parcours"],"de":["Musik hören","Offizielle Aufnahmen und Playlists","Chancen entdecken","Vorsingen, Castings und Jobs","Künstler finden","Profile und Werdegänge"],"ja":["音楽を聴く","公式音源とプレイリスト","募集情報を見る","オーディションと求人","アーティストを探す","プロフィールと活動歴"],"zh":["听音乐","官方录音和播放列表","查看演出与工作机会","试镜、选角与招聘","寻找艺术家","个人介绍和艺术经历"],"ar":["استمع إلى الموسيقى","تسجيلات وقوائم تشغيل رسمية","استكشف الفرص","تجارب الأداء وفرص العمل","اعثر على فنانين","ملفات ومسارات فنية"],"ru":["Слушать музыку","Официальные записи и плейлисты","Смотреть предложения","Прослушивания, кастинги и работа","Найти артистов","Профили и творческий путь"],"uk":["Слухати музику","Офіційні записи та плейлисти","Переглянути можливості","Прослуховування, кастинги й робота","Знайти артистів","Профілі й творчий шлях"]};
 const refresh=()=>{
  const lang=(document.documentElement.lang||'en').split('-')[0];
  const copy=Object.hasOwn(words,lang)?words[lang]:words.en;
  const labels=Object.hasOwn(shortcuts,lang)?shortcuts[lang]:shortcuts.en;
  for(const a of document.querySelectorAll('[data-home-shortcut]'))a.textContent=labels[Number(a.dataset.homeShortcut)];
  for(const element of document.querySelectorAll('[data-home-flow]'))element.textContent=copy[Number(element.dataset.homeFlow)];
 };
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 refresh();
})();
