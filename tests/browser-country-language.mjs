import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(resolve(process.env.B6L_PLAYWRIGHT_ROOT, 'package.json'));
const { chromium } = require('playwright');
const root = process.cwd();
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' };
const server = createServer((req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    let file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) throw Error('path');
    if (statSync(file).isDirectory()) file = resolve(file,'index.html');
    if (!statSync(file).isFile()) throw Error('file');
    res.writeHead(200, {'Content-Type':mime[extname(file)] || 'application/octet-stream'});
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({headless:true});
const paths = ['/', '/catalogue.html', '/label/', '/raio-x/estudio/', '/mesa-de-stems/'];
try {
  for (const mobile of [false,true]) {
    for (const path of paths) {
      for (const scenario of ['country','manual','explicit','offline']) {
        const context = await browser.newContext({viewport: mobile ? {width:390,height:844} : {width:1440,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
        let requests = 0;
        if (scenario === 'manual') await context.addInitScript(()=>localStorage.setItem('b6l-language-manual','pt'));
        await context.route('**/*',async route=>{
          const url = new URL(route.request().url());
          if (url.hostname === 'studiosb6l-artists-api.studiosb6l.workers.dev' && url.pathname === '/api/public/locale') {
            requests++;
            return route.fulfill({status:scenario === 'offline' ? 503 : 200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({language:'ja'})});
          }
          if (url.origin !== base || ['image','media','font'].includes(route.request().resourceType())) return route.abort();
          return route.continue();
        });
        const page = await context.newPage();
        const suffix = scenario === 'explicit' ? '?lang=es#demo' : '?view=wide#demo';
        await page.goto(base + path + suffix,{waitUntil:'domcontentloaded',timeout:30000});
        if (scenario === 'country' || scenario === 'manual') {
          const expected = scenario === 'country' ? 'ja' : 'pt';
          await page.waitForURL(u=>u.pathname === path && u.searchParams.get('lang') === expected && u.hash === '#demo',{timeout:15000});
          assert.equal(new URL(page.url()).searchParams.get('view'),'wide');
          if (scenario === 'manual') assert.equal(requests,0);
          else assert.equal(requests,1);
        } else {
          await page.waitForTimeout(600);
          assert.equal(new URL(page.url()).searchParams.get('lang'),scenario === 'explicit' ? 'es' : null);
          assert.equal(requests,scenario === 'explicit' ? 0 : 1);
        }
        console.log('PASS',mobile ? 'mobile' : 'desktop',path,scenario);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  await new Promise(r=>server.close(r));
}
