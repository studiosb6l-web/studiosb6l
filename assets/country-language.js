(() => {
  'use strict';
  const supported = new Set(['en','pt','es','fr','de','ja','zh','ar','ru','uk']);
  const setting = 'b6l-language-manual';
  const sessionKey = 'b6l-country-language-v1';
  const current = new URL(location.href);
  // Phase 1: the home has complete copy for all ten languages.
  if (current.pathname !== '/' || current.searchParams.has('lang') || location.hash === '#playlists') return;
  const manual = () => {
    try { return supported.has(localStorage.getItem(setting)); } catch { return false; }
  };
  if (manual()) return;
  const apply = language => {
    if (!supported.has(language) || language === 'en' || manual()) return;
    const target = new URL(location.href);
    if (target.pathname !== current.pathname || target.searchParams.has('lang') || target.hash === '#playlists') return;
    target.searchParams.set('lang', language);
    location.replace(target.href);
  };
  let saved;
  try { saved = sessionStorage.getItem(sessionKey); } catch {}
  if (supported.has(saved)) { apply(saved); return; }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 900);
  fetch('https://studiosb6l-artists-api.studiosb6l.workers.dev/api/public/locale',{
    method:'GET',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal
  }).then(response => response.ok ? response.json() : null).then(result => {
    if (controller.signal.aborted || !supported.has(result?.language)) return;
    try { sessionStorage.setItem(sessionKey,result.language); } catch {}
    apply(result.language);
  }).catch(() => {}).finally(() => clearTimeout(timeout));
})();
