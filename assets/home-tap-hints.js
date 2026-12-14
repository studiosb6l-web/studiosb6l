(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window)) return;
  const selectors = [
    '#b6l-listening-lab [data-b6l-guide][href]',
    '#b6l-direct-access a[href]',
    '#b6l-founder-profile-link[href]',
    '#b6l-discography-entry a[href]',
    'a#b6l-discography-entry[href]',
    '#b6l-music-paths a.b6l-music-path[href]',
    '#b6l-professional-directory article a[href]',
    'a#b6l-opportunities-cta[href]'
  ];
  const targets = [...document.querySelectorAll(selectors.join(','))];
  if (!targets.length) return;
  const hand = document.createElement('span');
  hand.id = 'b6l-home-tap-hint';
  hand.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 42 46');
  svg.setAttribute('focusable', 'false');
  const ring = document.createElementNS(svg.namespaceURI, 'circle');
  ring.setAttribute('class', 'b6l-hint-ripple');
  ring.setAttribute('cx', '17');
  ring.setAttribute('cy', '7');
  ring.setAttribute('r', '5');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', '#e3c88f');
  ring.setAttribute('stroke-width', '1.8');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', 'M14 24V9a3 3 0 0 1 6 0v12h.6a2.8 2.8 0 0 1 5-.9l.3 1a2.7 2.7 0 0 1 4.7.7l.3.8a2.8 2.8 0 0 1 4.8 2v5c0 3.8-1.6 6.7-4.1 9.5V43H18v-3.1c-1.5-.8-3-2-4.5-3.5L7 29.3a2.9 2.9 0 0 1 4-4.1l3 2.5z');
  path.setAttribute('fill', '#fff');
  path.setAttribute('stroke', '#151515');
  path.setAttribute('stroke-width', '1.9');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(ring, path);
  hand.append(svg);
  document.body.append(hand);

  const observed = new Set(), shown = new WeakSet();
  let timer = 0, removal = 0, dismissed = false, budget = 2;
  const vv = window.visualViewport;
  const position = () => (vv?.pageTop ?? scrollY) * (vv?.scale ?? 1);
  let lastBudgetAt = position();
  const hide = () => { clearTimeout(removal); hand.classList.remove('is-visible'); };
  const cancel = () => { clearTimeout(timer); timer = 0; hide(); };
  const allowed = () => !dismissed && !document.hidden && !reduced.matches;
  const queue = (delay = 520) => {
    clearTimeout(timer);
    timer = allowed() && budget > 0 ? setTimeout(showNext, delay) : 0;
  };
  function showNext() {
    timer = 0;
    if (!allowed() || budget < 1 || hand.classList.contains('is-visible')) return;
    if (document.querySelector('#b6l-door-intro[data-curtain], dialog[open]')) return;
    const sx = vv?.offsetLeft || 0, sy = vv?.offsetTop || 0;
    const vw = vv?.width || innerWidth, vh = vv?.height || innerHeight;
    const size = Math.min(88, Math.max(26, 34 / (vv?.scale || 1)));
    for (const a of targets) {
      if (!observed.has(a) || shown.has(a) || !a.isConnected || a.closest('[hidden], [inert], [aria-disabled="true"]')) continue;
      const r = a.getBoundingClientRect();
      if (r.top < sy + 8 || r.bottom > sy + vh - 22 || r.width < size) continue;
      const rtl = getComputedStyle(a).direction === 'rtl';
      const x = Math.round(r.left + r.width * (rtl ? .24 : .76)), y = Math.round(r.top + r.height * .57);
      if (x < sx + size / 2 || x > sx + vw - size / 1.3 || !a.contains(document.elementFromPoint(x, y))) continue;
      hand.style.width = size + 'px';
      hand.style.height = size + 'px';
      hand.style.left = Math.round(x - size * .4) + 'px';
      hand.style.top = Math.round(y - size * .15) + 'px';
      shown.add(a);
      budget--;
      hand.classList.add('is-visible');
      removal = setTimeout(() => { hide(); queue(460); }, 1650);
      return;
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.intersectionRatio >= .72) observed.add(e.target);
      else observed.delete(e.target);
    }
    if (!timer && !hand.classList.contains('is-visible')) queue();
  }, { threshold: [.72] });
  targets.forEach(a => observer.observe(a));
  const move = () => {
    const current = position();
    if (Math.abs(current - lastBudgetAt) >= 92) { lastBudgetAt = current; budget = 2; }
    cancel(); queue();
  };
  addEventListener('scroll', move, {passive:true});
  vv?.addEventListener('scroll', move, {passive:true});
  vv?.addEventListener('resize', move, {passive:true});
  addEventListener('pointerdown', cancel, {passive:true});
  addEventListener('keydown', e => { if (e.key === 'Escape') dismissed = true; cancel(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); else queue(); });
  reduced.addEventListener('change', () => { if (reduced.matches) cancel(); else queue(); });
  // Re-evaluate once the welcome curtain is removed, without interrupting it.
  const curtain = document.getElementById('b6l-door-intro');
  if (curtain) new MutationObserver((_, o) => { if (curtain.isConnected) return; o.disconnect(); queue(); }).observe(curtain.parentNode, {childList:true});
})();
