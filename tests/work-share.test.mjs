import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
for (const path of ['obras/romeo-e-julieta','obras/salmo-130-de-profundis','obras/salve-regina','en/works/romeo-and-juliet','en/works/psalm-130-de-profundis','en/works/salve-regina']) {
  test(path + ' shares its own canonical URL just below the player', () => {
    const page = read(path + '/index.html');
    const section = page.match(/<section class="work-share"[\s\S]*?<\/section>/)[0];
    assert.ok(page.indexOf(section) > page.indexOf('</iframe>'));
    assert.ok(section.includes('value="https://www.studiosb6l.com/' + path + '/"'));
    const isRx = path === 'obras/romeo-e-julieta';
    for (const network of isRx ? ['','Instagram','TikTok'] : ['Facebook','Instagram','TikTok']) assert.ok(section.includes('data-copy="' + network + '"'));
    assert.equal((section.match(/<svg aria-hidden="true"/g) ?? []).length, 3);
    assert.ok(page.includes('defer src="/assets/work-share.js"'));
    assert.doesNotMatch(section, /src="https?:|<form/);
    const external=[...section.matchAll(/href="(https:[^"]+)"/g)].map(m=>new URL(m[1]));
    if (isRx) {
      assert.equal(external.length,1);
      assert.equal(external[0].origin,'https://www.facebook.com');
      assert.equal(external[0].pathname,'/sharer/sharer.php');
      assert.equal(external[0].searchParams.get('u'),'https://www.studiosb6l.com/'+path+'/');
    } else assert.equal(external.length,0);
  });
}
function mount({ share, writeText } = {}) {
  const button = () => ({ hidden:true, addEventListener(_, fn) { this.click = fn; } });
  const network = Object.assign(button(), {dataset: {copy:'Instagram'}});
  const native = button(), manual = {}, status = {};
  const link = {value:'https://www.studiosb6l.com/obras/romeo-e-julieta/', focus() {this.focused=true;}, select() {this.selected=true;}};
  const get = {'[data-work-link]':link, '[role="status"]':status, details:manual, '[data-native-share]':native};
  const section = {querySelector:s=>get[s], querySelectorAll:()=>[network]};
  const document = {title:'Romeu e Julieta', documentElement:{lang:'pt'}, querySelectorAll:()=>[section]};
  runInNewContext(read('assets/work-share.js'), {document,navigator:{clipboard:{writeText},share}});
  return {network,native,manual,status,link};
}
test('tap a social icon to copy the work URL, not to publish', async () => {
  let copied;
  const ui = mount({writeText: async value => { copied = value; }});
  await ui.network.click();
  assert.equal(copied, ui.link.value);
  assert.match(ui.status.textContent, /Instagram/);
  assert.equal(ui.native.hidden, true);
});
test('blocked clipboard opens a selectable fallback', async () => {
  const ui = mount({writeText: async () => { throw Error('denied'); }});
  await ui.network.click();
  assert.ok(ui.manual.open && ui.link.focused && ui.link.selected);
});
test('mobile sharing is one deliberate tap; cancel leaves clipboard alone', async () => {
  let shown = 0, copied = 0;
  let url;
  const ui = mount({share: async (data) => { shown++; url = data.url; throw {name:'AbortError'}; },
    writeText: async () => { copied++; }});
  assert.equal(ui.native.hidden, false);
  assert.equal(shown, 0);
  await ui.native.click();
  assert.equal(url, ui.link.value);
  assert.equal(shown, 1);
  assert.equal(copied, 0);
});

// Reference run only: this comment leaves production and test assertions unchanged.
