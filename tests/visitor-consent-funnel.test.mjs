import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const script = readFileSync(new URL('../assets/analytics-consent.js', import.meta.url), 'utf8');
const origin = 'https://www.studiosb6l.com';
const visitorLink = '/conta/?tipo=visitor&lang=pt#registration-panel';

function scenario({ consent, pathname = '/', pageOrigin = origin, loaded = false, storageDenied = false } = {}) {
  const handlers = {};
  const calls = [];
  const node = () => ({
    style: {}, appendChild() {}, setAttribute() {}, addEventListener() {},
  });
  const scripts = [];
  const document = {
    readyState: 'loading', documentElement: { lang: 'pt' },
    getElementById() { return null; },
    createElement() { return node(); }, body: node(),
    head: { appendChild(tag) { scripts.push(tag); } },
    addEventListener(type, cb) { (handlers[type] ??= []).push(cb); },
  };
  const ctx = {
    URL, document,
    location: { origin: pageOrigin, pathname, href: pageOrigin + pathname + '?private=one#two' },
    localStorage: { getItem() { if (storageDenied) throw Error('unavailable'); return consent; } },
    b6lAnalyticsLoaded: loaded,
    gtag: (...args) => calls.push(JSON.parse(JSON.stringify(args))),
  };
  ctx.window = ctx;
  runInNewContext(script, ctx);

  function click(href) {
    const anchor = href ? { href } : null;
    const event = { target: { closest: selector => selector === 'a[href]' ? anchor : null } };
    for (const handler of handlers.click) handler(event);
  }

  return { calls, scripts, click, init: () => handlers.DOMContentLoaded[0](), consent: value => (consent = value) };
}

test('the library is never requested before consent or after a refusal', () => {
  for (const consent of [null, 'no']) {
    const h = scenario({ consent });
    h.init();
    h.click(visitorLink);
    assert.deepEqual(h.scripts, []);
    assert.deepEqual(h.calls, []);
  }
});

test('the public visitor CTA sends one fixed event and no URL values after consent', () => {
  const h = scenario({ consent: 'yes', loaded: true });
  h.click('/conta/?tipo=visitor&lang=pt&referrer=sensitive#registration-panel');
  assert.deepEqual(h.calls, [['event', 'visitor_signup_click', {
    send_to: 'G-5R9B2QN6V1', entry_point: 'homepage',
    page_location: origin + '/', page_referrer: ''
  }]]);
});

test('unrelated links, same-path foreign destinations and private pages are not measured', () => {
  const urls = ['/conta/?tipo=pro', '/conta/verify?tipo=visitor', 'https://fake.example' + visitorLink, null];
  const h = scenario({ consent: 'yes', loaded: true });
  urls.forEach(h.click);
  assert.deepEqual(h.calls, []);
  for (const opts of [{ pathname: '/conta/' }, { pageOrigin: 'https://example.test' }]) {
    const x = scenario({ consent: 'yes', loaded: true, ...opts });
    x.click(visitorLink);
    assert.deepEqual(x.calls, []);
  }
});

test('revoking consent and unavailable local storage prevent tracking even with an existing library', () => {
  const a = scenario({ consent: 'yes', loaded: true });
  a.consent('no');
  a.click(visitorLink);
  const b = scenario({ consent: 'yes', loaded: true, storageDenied: true });
  b.click(visitorLink);
  assert.deepEqual(a.calls, []);
  assert.deepEqual(b.calls, []);
});
