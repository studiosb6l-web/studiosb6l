(() => {
  const box = document.getElementById('rx-access-gate');
  const close = document.getElementById('rx-gate-close');
  if (!box || !close) return;
  let previous = null;
  const restoreFocus = () => { box.hidden = true; if (previous) previous.focus(); };
  document.querySelectorAll('[data-rx-requires-plan]').forEach(button => button.addEventListener('click', () => {
    previous = button;
    box.hidden = false;
    if (typeof box.showModal === 'function') { if (!box.open) box.showModal(); }
    else { box.setAttribute('open',''); box.scrollIntoView({block:'center'}); }
    close.focus();
  }));
  close.addEventListener('click', () => {
    if (typeof box.close === 'function' && box.open) box.close();
    else { box.removeAttribute('open'); restoreFocus(); }
  });
  box.addEventListener('close', restoreFocus);
})();
