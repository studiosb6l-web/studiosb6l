(() => {
  const panel = document.querySelector('.control-room');
  if (!panel) return;
  const scroller = panel.querySelector('.ctrl-scroll');
  const board = panel.querySelector('.ctrl-board');
  const display = panel.querySelector('#ctrl-zoom');
  const dialog = panel.querySelector('.ctrl-dialog');
  const title = panel.querySelector('#ctrl-dialog-title');
  const content = dialog.querySelector('div');
  const baseWidth = 1160;
  let scale = 1;
  let opener = null;
  let mode = 'fit';
  function fittingScale() { return Math.min(1, Math.max(.25, (scroller.clientWidth - 1) / baseWidth)); }
  function apply(next, keepCenter = false) {
    const center = (scroller.scrollLeft + scroller.clientWidth / 2) / scale;
    scale = Math.max(.25, Math.min(1.75, next));
    board.style.setProperty('--console-zoom', String(scale));
    display.textContent = Math.round(scale * 100) + '%';
    scroller.scrollLeft = keepCenter ? Math.max(0, center * scale - scroller.clientWidth / 2) : 0;
  }
  function initialize() {
    // At small widths retain readable console text and allow horizontal panning.
    apply(Math.max(.76, fittingScale()));
  }
  initialize();
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { if (mode === 'fit') initialize(); }).observe(scroller);
  }
  panel.querySelectorAll('[data-pan]').forEach(button => button.addEventListener('click', () => {
    scroller.scrollBy({left: Number(button.dataset.pan) * Math.max(140, scroller.clientWidth * .72), behavior: 'instant'});
  }));
  panel.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
    mode = 'manual';
    const action = button.dataset.zoom;
    if (action === 'fit') apply(fittingScale());
    if (action === 'reset') apply(1);
    if (action === 'out') apply(scale / 1.18, true);
    if (action === 'in') apply(scale * 1.18, true);
  }));
  panel.querySelectorAll('.ctrl-expand').forEach(button => button.addEventListener('click', () => {
    if (typeof dialog.showModal !== 'function') return;
    opener = button;
    const graph = button.closest('.ctrl-scope');
    title.textContent = graph.querySelector('b').textContent;
    content.replaceChildren(graph.querySelector('svg').cloneNode(true));
    dialog.showModal();
  }));
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (opener) opener.focus(); });
})();
