/* Country is a first-visit suggestion, never a saved manual preference.
   Only opt in pages whose visible copy supports the full language set. */
(() => {
  'use strict';
  const supported = new Set(['en','pt','es','fr','de','ja','zh','ar','ru','uk']);
  const pages = new Set(['/', '/catalogue.html', '/label/', '/raio-x/estudio/', '/mesa-de-stems/']);
  const preference = 'b6l-language-manual';
  const sessionKey = 'b6l-country-language-v1';
  const current = new URL(location.href);
  if (!pages.has(current.pathname) || current.searchParams.has('lang')) return;

  const read = (storage, key) => {
    try { return storage.getItem(key); } catch { return null; }
  };
  const write = (storage, key, value) => {
    try { storage.setItem(key, value); } catch {}
  };
  const manual = () => read(localStorage, preference);
  const apply = language => {
    if (!supported.has(language) || !pages.has(location.pathname)) return;
    const target = new URL(location.href);
    if (target.pathname !== current.pathname || target.searchParams.has('lang')) return;
    const chosen = manual();
    const effective = supported.has(chosen) ? chosen : language;
    // The shared pages default to English. Preserve the hash and all other parameters.
    if (effective === 'en' && current.pathname === '/') return;
    target.searchParams.set('lang', effective);
    location.replace(target.href);
  };
  if (supported.has(manual())) { apply(manual()); return; }
  const cached = read(sessionStorage, sessionKey);
  if (supported.has(cached)) { apply(cached); return; }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 900);
  fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/public/locale', {
    method:'GET', credentials:'omit', cache:'no-store',
    referrerPolicy:'no-referrer', signal:controller.signal
  }).then(response => response.ok ? response.json() : null).then(result => {
    if (controller.signal.aborted || !supported.has(result?.language)) return;
    write(sessionStorage, sessionKey, result.language);
    apply(result.language);
  }).catch(() => {}).finally(() => clearTimeout(timeout));
})();
