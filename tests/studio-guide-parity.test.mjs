import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const locales = ['en','pt','es','fr','de','ja','zh','ar','ru','uk'];
const guides = {
  explorar: ['/raio-x/', 'raio-x-v2', 6, 1],
  analisar: ['/raio-x/estudio/', 'raio-x-v2', 4, 4],
  label: ['/label/', 'label-v2', 3, 4],
  planos: ['/conta/', 'planos-v2', 3, 0]
};

for (const [area,[route, media, features, controls]] of Object.entries(guides)) {
  test(area+' guide preserves visitor limits and all ten translated descriptions', () => {
    const source = readFileSync(new URL('../guias-estudio/'+area+'/index.html',import.meta.url),'utf8');
    const declarations = source.match(/^const (?:data|actions|languageNames)=.+;$/gm);
    assert.equal(declarations.length,3);
    const translations = runInNewContext(declarations.join('\n')+'\n({ data, ui, actions, languageNames })');
    const body = source.split('<body>')[1].split('<script>')[0];
    assert.ok(body.includes('id="liveTool" href="/conta/"'));
    assert.ok(source.includes(area+":'"+route+"'"));
    assert.equal([...body.matchAll(/<li><strong>/g)].length, features);
    assert.equal([...body.matchAll(/<button type="button" disabled aria-describedby="why">/g)].length, controls);
    assert.ok(source.includes("form-action 'none'; base-uri 'none'"));
    for (const locale of locales) {
      const [title, desc, steps, buttons] = translations.data[area][locale];
      assert.ok(title && desc && steps.every(([name,hint])=>Boolean(name && hint)));
      assert.equal(steps.length,features);
      assert.equal(buttons.length,controls);
      assert.ok(translations.languageNames[locale]);
      assert.ok(translations.ui[locale].videoFail);
      assert.equal(translations.actions[locale].length,3);
      assert.ok(body.includes('lang="'+locale+'" value="'+locale+'"'));
      if (locale !== 'pt') {
        assert.ok(existsSync(new URL('../assets/guias-estudio/'+media+'-'+locale+'.vtt',import.meta.url)));
      }
    }
  });
}
