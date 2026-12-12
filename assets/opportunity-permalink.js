(()=>{'use strict';
function update(){
 for(const row of document.querySelectorAll('[data-opportunity-expiry]')){
  const expires=Date.parse(row.dataset.opportunityExpiry);
  if(Number.isFinite(expires)&&expires>Date.now())continue;
  if(row.hasAttribute('data-opportunity-index')){row.hidden=true;continue;}
  const active=row.querySelector('[data-opportunity-active]'),closed=row.querySelector('[data-opportunity-closed]');
  if(active)active.remove();
  if(closed)closed.hidden=false;
 }
}
update();
window.addEventListener('pageshow',update);
setInterval(update,60000);
})();
