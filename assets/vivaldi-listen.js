document.querySelectorAll('button[data-share-track]').forEach(button=>{
 const track=button.closest('li[id]');
 const status=document.getElementById('copy-status');
 if(!track||!status||typeof navigator.clipboard?.writeText!=='function')return;
 button.hidden=false;
 button.addEventListener('click',async()=>{
  const link=new URL(location.pathname,location.origin);
  link.hash=track.id;
  try{await navigator.clipboard.writeText(link.href);status.textContent=button.dataset.copySuccess;}
  catch{location.hash=track.id;status.textContent=button.dataset.copyError;}
 });
});
