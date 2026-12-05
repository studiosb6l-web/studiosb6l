/* Consent-scoped analytics for the two promoted Raio-X recordings. */
(() => {
  'use strict';
  const origin = 'https://www.studiosb6l.com';
  const key = 'studiosb6l_analytics_consent';
  const id = 'G-5R9B2QN6V1';
  const tracks = new Map([
    ['/obras/before-forever/', 'before_forever'],
    ['/obras/theatrical-vicious-circle/', 'theatrical_vicious_circle']
  ]);
  if (location.origin !== origin || !tracks.has(location.pathname)) return;
  const query = new URLSearchParams(location.search);
  const fields = [...query.keys()];
  if (fields.some((name) => !['lang','utm_source','utm_medium','utm_campaign'].includes(name)) ||
      new Set(fields).size !== fields.length) return;
  if (location.hash && !['#listen','#work-analysis'].includes(location.hash)) return;
  const lang = query.get('lang') || document.documentElement.lang;
  if (!['pt','pt-PT','en','es','fr','de','ja','zh','ar','ru','uk'].includes(lang)) return;
  const tagged = ['utm_source','utm_medium','utm_campaign'].some((name) => query.has(name));
  const source = query.get('utm_source');
  if (tagged && (!['youtube','linkedin'].includes(source) || query.get('utm_medium') !== 'organic_social' ||
      query.get('utm_campaign') !== 'raiox')) return;
  const page = origin + location.pathname;
  const safeFields = Object.freeze({
    page_location:page, page_referrer:origin+'/', ignore_referrer:true
  });
  const choice = () => { try { return localStorage.getItem(key); } catch { return null; } };
  let playing = false, previous, count = 0, emitted = false;
  function reset() { previous = undefined; count = 0; }
  function emit() {
    if (emitted || choice() !== 'yes') return;
    emitted = true;
    if (typeof window.gtag !== 'function') {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function() { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, {
        ...safeFields, send_page_view:false, allow_google_signals:false,
        allow_ad_personalization_signals:false
      });
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      script.referrerPolicy = 'no-referrer';
      document.head.appendChild(script);
    }
    const campaign = tagged ? { entry_source:source, entry_medium:'organic_social', entry_campaign:'raiox' } : {};
    window.gtag('event','raio_x_play',{
      ...safeFields, ...campaign, send_to:id, track_key:tracks.get(location.pathname)
    });
  }
  window.B6LRaioxAnalytics = Object.freeze({
    begin(){ playing = true; reset(); },
    seek(){ reset(); },
    stop(){ playing = false; reset(); },
    progress(ms){
      if (!playing || emitted || choice() !== 'yes' || !Number.isFinite(ms) || ms < 0) {
        reset();
        return;
      }
      const delta = ms-previous;
      count = delta > 0 && delta <= 1600 ? count+1 : 0;
      previous = ms;
      if (count >= 2) emit();
    }
  });
  // This is the same optional preference key used by the homepage.
  const listen = document.getElementById('listen');
  if (!listen) return;
  const pt = lang.startsWith('pt');
  const box = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = pt ? 'Privacidade e estatísticas' : 'Privacy and analytics';
  const copy = document.createElement('p');
  copy.textContent = pt ?
    'As estatísticas são opcionais. Se aceitares, contamos a reprodução desta faixa com o Google Analytics.' :
    'Analytics are optional. If you accept, Google Analytics will count playback of this recording.';
  const actions = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role','status');
  function report() {
    const current = choice();
    status.textContent = current === 'yes' ? (pt ? 'Estatísticas aceites.' : 'Analytics accepted.') :
      current === 'no' ? (pt ? 'Estatísticas recusadas.' : 'Analytics declined.') : '';
  }
  for(const [value,label] of [['no',pt?'Recusar':'Decline'],['yes',pt?'Aceitar':'Accept']]){
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = label;
    button.addEventListener('click',() => {
      try { localStorage.setItem(key,value); } catch { return; }
      window['ga-disable-'+id] = value !== 'yes';
      reset();
      report();
      if (value === 'no' && emitted) location.reload();
    });
    actions.appendChild(button);
  }
  report();
  box.open = choice() === null;
  box.append(title,copy,actions,status);
  listen.appendChild(box);
})();
