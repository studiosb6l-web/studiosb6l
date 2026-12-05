(() => {
 'use strict';
 const frame=document.querySelector('iframe[hidden][data-rx-player],iframe[hidden][data-rx-studio-player]');
 const status=document.querySelector('[data-rx-player-status]');
 if(!frame||!status)return;
 const pt=/^pt(?:-|$)/i.test(document.documentElement.lang);
 const unavailable=()=>{
  if(!frame.hidden)return;
  status.textContent=pt
   ? 'Não foi possível abrir o leitor aqui. Se estás no Facebook, abre esta página no navegador para ouvires com os gráficos, ou usa a ligação para o SoundCloud.'
   : 'The player could not open here. If you are in Facebook, open this page in your browser to listen with the charts, or use the SoundCloud link.';
 };
 const timer=setTimeout(unavailable,10000);
 frame.addEventListener('b6l:raiox-reader-ready',()=>{
  clearTimeout(timer);
  frame.hidden=false;
  status.hidden=true;
 },{once:true});
})();
