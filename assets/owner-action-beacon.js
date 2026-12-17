/* First-party aggregate measurement. No IDs, saved state, URLs or search terms. */
(function(){
  if(window.b6lOwnerActionBeacon)return;
  window.b6lOwnerActionBeacon=true;
  const endpoint='https://studiosb6l-artists-api.studiosb6l.workers.dev/api/site-action-count';
  const care=()=>{try{return localStorage.getItem('studiosb6l_analytics_consent')==='yes';}catch{return false;}};
  const send=(kind)=>{
    if(!care())return;
    fetch(endpoint,{method:'POST',body:kind,credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'}).catch(()=>{});
  };
  let counted=false;
  const page=()=>{if(!counted&&care()){counted=true;send('p');}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',page,{once:true});else page();
  document.addEventListener('b6l:statistics-accepted',page);
  document.addEventListener('pageshow',e=>{if(e.persisted){counted=false;page();}});
  document.addEventListener('toggle',e=>{
    if(e.target.matches?.('details[data-b6l-count-window],dialog[data-b6l-count-window]') && (e.newState==='open'||(!e.newState&&e.target.open)))send('w');
  },true);
  document.addEventListener('submit',e=>{if(e.target.matches?.('form[data-b6l-count-search]'))send('s');},true);
})();
