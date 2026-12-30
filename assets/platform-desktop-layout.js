/* Match the live homepage layout on mobile devices. No gesture interception. */
(() => {
  if (document.documentElement.hasAttribute('data-b6l-native-mobile')) return;
  const size = Math.min(window.screen.width, window.screen.height);
  const nav = window.navigator;
  const mobileDevice = /\b(?:Android|iPhone|iPad|iPod)\b/i.test(nav.userAgent) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const narrowTouch = size > 0 && size <= 600 && window.matchMedia('(pointer: coarse)').matches;
  if ((!mobileDevice && !narrowTouch) || new URLSearchParams(window.location.search).get('view') === 'mobile') return;
  document.querySelector('meta[name="viewport"]').content = 'width=1440';
  document.documentElement.setAttribute('data-b6l-phone-desktop-view', '');
  if (size > 600) document.documentElement.setAttribute('data-b6l-wide-tablet', '');
})();

// Share the language picker with public pages without changing their locale routing.
(() => {
  const selector='script#b6l-unified-language-loader';
  if(typeof document.head?.append !== 'function')return;
  if(document.querySelector(selector))return;
  const script=document.createElement('script');
  script.src='/assets/unified-language-picker.js?v=2';
  script.id='b6l-unified-language-loader';
  script.setAttribute('data-b6l-unified-language-loader','');
  document.head.append(script);
})();

// Same navigation cue on every page using this shared shell.
(() => {
  if (document.querySelector('[data-b6l-entry-style]')) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/platform-entry-cues.css?v=1';
  css.setAttribute('data-b6l-entry-style','');
  const js = document.createElement('script');
  js.src = '/assets/platform-entry-cues.js?v=1';
  document.head.append(css, js);
})();

// Opt in only public pages with a shared, translated studio interface.
// Account, payment and licensing routes retain their own language handling.
(() => {
  if (typeof location === 'undefined' || !document.head) return;
  const paths = new Set(['/', '/catalogue.html', '/label/', '/raio-x/estudio/', '/mesa-de-stems/']);
  if (!paths.has(location.pathname) || document.querySelector('script[data-b6l-country-language]')) return;
  const script = document.createElement('script');
  script.src = '/assets/country-language.js?v=1';
  script.setAttribute('data-b6l-country-language', '');
  document.head.append(script);
})();
