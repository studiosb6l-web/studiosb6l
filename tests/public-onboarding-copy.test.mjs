import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const lang of ['en','es','fr','de','ja','zh','ar','ru','uk']) test(lang+' artist landing points to account access',()=>{
 const page=read('artistas/'+lang+'/index.html');
 const box=page.match(/<section class="panel" aria-labelledby="private-area-title">([^]*?)<\/section>/)[1];
 assert.ok(box.includes('href="/conta/?lang='+lang+'"') && box.includes('VISITOR'));
 assert.doesNotMatch(box,/UNDER CONSTRUCTION|EN CONSTRUCCIÓN|EN CONSTRUCTION|IM AUFBAU|準備中|建设中|قيد الإنشاء|В РАЗРАБОТКЕ|У РОЗРОБЦІ/);
 assert.ok(page.includes('name="robots" content="index,follow"'));
});
for(const p of ['index.html','catalogue.html']) test(p+' presents current sign-up and retains paid-plan caveats outside snippets',()=>{
 const page=read(p);
 assert.match(page, /id="professional-access-note">Cria uma conta VISITOR gratuita/);
 assert.match(page, /data-nosnippet id="b6l-membership-preview"/);
 assert.match(page,/Check the plans available in your account before subscribing\. Automatic renewal until cancellation\./);
 assert.doesNotMatch(page,/INSTITUTIONAL PREMIUM|INSTITUCIONAL PREMIUM|358[.,]80/i);
 assert.match(page,/PRO BUSINESS/);
 assert.doesNotMatch(page,/Direct file uploads remain in preparation|Les comptes privés et les téléchargements directs sont en cours de développement/);
});
for(const p of ['promotores','empresas']) test(p+' has account access and a separate proposal route',()=>{
 const page=read(p+'/index.html');
 assert.match(page,/href="\/conta\/\?area=(promoter|company)#registration-panel"/);
 assert.match(page,/class="note" data-nosnippet>O formulário prepara uma proposta por email/);
 assert.doesNotMatch(page,/EM CONSTRUÇÃO — AGUARDE/);
});

test('account onboarding no longer offers the paused Institutional Premium selection',()=>{
 const page=read('conta/index.html');
 assert.doesNotMatch(page,/INSTITUTIONAL_PREMIUM/);
 assert.match(page,/PRO_BUSINESS/);
});
