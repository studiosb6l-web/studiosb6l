(() => {
  'use strict';
  let instance=0;
  document.addEventListener('DOMContentLoaded',()=>mount(document.getElementById('work-analysis')),{once:true});
  function mount(analysis){
  if (!analysis || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const names = {
    pt:['Ampliar','Fechar'], en:['Enlarge','Close'], es:['Ampliar','Cerrar'], fr:['Agrandir','Fermer'],
    de:['Vergrößern','Schließen'], ja:['拡大','閉じる'], zh:['放大','关闭'], ar:['تكبير','إغلاق'],
    ru:['Увеличить','Закрыть'], uk:['Збільшити','Закрити']
  };
  const pageLang = (document.querySelector('[data-rx-studio]')?.lang || document.documentElement.lang || 'en').split('-')[0];
  const [enlarge,close] = names[pageLang] || names.en;
  const dialog = document.createElement('dialog');
  dialog.className = 'rx-chart-dialog';
  const dialogTitle='rx-chart-dialog-title-'+(++instance);
  dialog.setAttribute('aria-labelledby',dialogTitle);
  dialog.lang = pageLang;
  const head = document.createElement('header');
  const title = document.createElement('h2');
  title.id = dialogTitle;
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = close;
  dismiss.autofocus = true;
  head.append(title,dismiss);
  const chart = document.createElement('div');
  chart.className = 'rx-zoom-surface';
  const labels = document.createElement('p');
  labels.className = 'rx-zoom-readings';
  dialog.append(head,chart,labels);
  const entries = Array.from(analysis.querySelectorAll('article')).flatMap(card => {
    const source = card.querySelector('canvas, svg.rx-idle-graph');
    const heading = card.querySelector('h3');
    return source && heading ? [{card,source,heading}] : [];
  });
  if (!entries.length) return;
  document.body.append(dialog);

  let opener, active, mirror, ctx, frame = 0, last = -Infinity;
  function paint(now) {
    if (!active || !dialog.open) return;
    if (now - last >= 65) {
      last = now;
      if (ctx) {
        const {width,height} = active.source;
        if (width > 0 && height > 0) {
          if (mirror.width !== width) mirror.width = width;
          if (mirror.height !== height) mirror.height = height;
          ctx.clearRect(0,0,width,height);
          ctx.drawImage(active.source,0,0);
        }
      }
      const reading = [...active.card.querySelectorAll('output, .analysis-live, .analysis-labels')]
        .map(node => node.innerText?.trim() || node.textContent.trim()).filter(Boolean).join('\n');
      if (labels.textContent !== reading) labels.textContent = reading;
    }
    frame = requestAnimationFrame(paint);
  }
  function show(entry, button) {
    if (dialog.open) return;
    const source = entry.source;
    const isCanvas = source.tagName.toLowerCase() === 'canvas';
    const graphicName = source.getAttribute('aria-label') || entry.heading.textContent.trim();
    const cardLang = entry.heading.closest('[lang]')?.lang || pageLang;
    title.textContent = entry.heading.textContent;
    title.lang = cardLang;
    opener = button;
    active = entry;
    mirror = isCanvas ? document.createElement('canvas') : source.cloneNode(true);
    mirror.removeAttribute('id');
    mirror.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    mirror.removeAttribute('class');
    mirror.setAttribute('role','img');
    mirror.removeAttribute('aria-hidden');
    mirror.setAttribute('aria-label',graphicName);
    mirror.lang = cardLang;
    chart.replaceChildren(mirror);
    ctx = isCanvas ? mirror.getContext('2d') : null;
    dialog.showModal();
    dismiss.focus();
    last = -Infinity;
    paint(performance.now());
  }
  dismiss.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);
    frame = 0;
    active = mirror = ctx = null;
    chart.replaceChildren();
    labels.textContent = '';
    if (opener?.isConnected) opener.focus({preventScroll:true});
  });
  for (const entry of entries) {
    const {heading} = entry;
    const row=heading.parentElement?.classList.contains('rx-chart-heading')
      ?heading.parentElement:document.createElement('div');
    if(!row.isConnected){row.className='rx-chart-heading';heading.before(row);row.append(heading);}
    row.querySelector('.rx-chart-enlarge')?.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rx-chart-enlarge';
    button.textContent = enlarge;
    button.setAttribute('aria-label',enlarge + ': ' + heading.textContent.trim());
    button.setAttribute('aria-haspopup','dialog');
    row.append(button);
    button.addEventListener('click',()=>show(entry,button));
  }
  return ()=>{
    if(dialog.open)dialog.close();
    cancelAnimationFrame(frame);
    dialog.remove();
  };
  }
  globalThis.B6LRaioZoomMount=mount;
})();
