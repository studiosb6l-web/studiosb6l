/* A cue for navigable cards, never for informational panels or tool operations. */
(() => {
  const marker = 'data-b6l-entry-cue';
  const excluded = '[data-no-entry-cue],[hidden],[inert],[aria-disabled="true"],[aria-current="page"],[role="tab"],[role="menuitem"],[role="option"],[role="switch"],[contenteditable="true"]';
  const inChrome = 'footer,.site-header,.topbar,.language-switcher,[data-language-picker],#b6l-unified-language,[role="navigation"]';
  const card = '.card,.tile,.action,.button,.btn,.cta,.primary,.secondary,.ghost,.launch,.private-launch,.catalog-service,.b6l-founder-gateway-link,.b6l-discovery-card,.b6l-music-path,.b6l-card,.opportunity-card,.directory-card,[data-b6l-guide],[data-rx-action],#presentation-join-link,.ctrl-actions a,.hero-actions a,.studio-top-link';
  const targetHref = a => {
    const raw = a.getAttribute('href')?.trim();
    if (!raw || raw === '#' || a.hasAttribute('download')) return false;
    try {
      const url = new URL(raw, document.baseURI);
      return ['https:','http:','mailto:','tel:'].includes(url.protocol);
    } catch { return false; }
  };
  function eligible(el) {
    if (el.closest(excluded) || el.disabled || el.closest('svg') || !el.textContent.trim()) return false;
    if (el.hasAttribute('data-entry-cue')) return el.tagName !== 'A' || targetHref(el);
    if (el.tagName === 'SUMMARY') return el.parentElement?.tagName === 'DETAILS' && !el.closest('nav,header,footer');
    if (el.tagName === 'BUTTON') return el.type === 'button' && el.getAttribute('aria-haspopup') === 'dialog' &&
      !el.closest('form,nav,header,footer,dialog,[role="toolbar"]');
    if (!targetHref(el) || el.hasAttribute('hreflang')) return false;
    if (el.closest(inChrome)) return false;
    if (el.matches(card)) return true;
    if (el.closest('nav,header,label,h1,h2,h3,h4,dialog')) return false;
    if (el.getAttribute('lang') && el.closest('nav,[aria-label*="anguage"]')) return false;
    return !!el.closest('main,section,article,.card') || el.closest('body')?.id === 'home';
  }
  const candidates = 'a[href],button[aria-haspopup="dialog"],summary,[data-entry-cue]';
  let pending = false;
  function refresh() {
    pending = false;
    document.querySelectorAll(candidates + ',[' + marker + ']').forEach(node => {
      const show = node.matches(candidates) && eligible(node);
      if (show !== node.hasAttribute(marker)) node.toggleAttribute(marker, show);
    });
  }
  function queue() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(refresh);
    }
  }
  function start() {
    refresh();
    new MutationObserver(records => {
      if (records.some(record => record.type === "attributes" ||
        [...record.addedNodes].some(node => node.nodeType === 1))) queue();
    }).observe(document.body, {
      childList:true, subtree:true, attributes:true,
      attributeFilter:['href','hidden','disabled','aria-disabled','aria-current','aria-haspopup','inert','data-entry-cue','data-no-entry-cue']
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
