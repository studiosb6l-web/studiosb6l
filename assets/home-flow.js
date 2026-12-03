(() => {
 const words={
  en:['What are you looking for?','Find creative work, discover artists or listen to original music.','Search this platform','Find','Explore all sections','AUDITIONS, CASTINGS & JOBS','Find your next opportunity','Verified openings, creative classifieds and featured opportunities in one place.'],
  pt:['O que procuras?','Encontra trabalho, descobre artistas ou ouve música original.','Pesquisa na plataforma','Pesquisar','Explorar todas as áreas','AUDIÇÕES, CASTINGS E EMPREGO','Encontra a tua próxima oportunidade','Ofertas verificadas, classificados e oportunidades em destaque, no mesmo lugar.'],
  es:['¿Qué buscas?','Encuentra trabajo, descubre artistas o escucha música original.','Busca en la plataforma','Buscar','Explorar todas las áreas','AUDICIONES, CASTINGS Y EMPLEO','Encuentra tu próxima oportunidad','Ofertas verificadas, clasificados y oportunidades destacadas en un solo lugar.'],
  fr:['Que recherches-tu ?','Trouve du travail, découvre des artistes ou écoute de la musique originale.','Rechercher sur la plateforme','Rechercher','Explorer toutes les rubriques','AUDITIONS, CASTINGS ET EMPLOIS','Trouve ta prochaine opportunité','Offres vérifiées, petites annonces et opportunités à la une au même endroit.'],
  de:['Was suchst du?','Finde kreative Arbeit, entdecke Künstler oder höre Originalmusik.','Plattform durchsuchen','Suchen','Alle Bereiche entdecken','VORSINGEN, CASTINGS UND JOBS','Finde deine nächste Chance','Geprüfte Angebote, Kleinanzeigen und ausgewählte Möglichkeiten an einem Ort.']
 };
 const refresh=()=>{
  const lang=(document.documentElement.lang||'en').split('-')[0];
  const copy=Object.hasOwn(words,lang)?words[lang]:words.en;
  for(const element of document.querySelectorAll('[data-home-flow]'))element.textContent=copy[Number(element.dataset.homeFlow)];
 };
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 refresh();
})();
