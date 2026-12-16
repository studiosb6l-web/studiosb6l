(() => {
 const link=document.getElementById('mesa-free-trial');
 if(!link)return;
 fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/stems/local-trial/availability',{
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'
 }).then(r=>r.ok?r.json():null).then(info=>{if(info?.available===true)link.hidden=false;}).catch(()=>{});
})();
