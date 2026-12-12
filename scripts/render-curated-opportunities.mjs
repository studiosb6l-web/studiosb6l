import { generate } from './render-opportunity-permalinks.mjs';
import fs from 'node:fs';
import {ACCOUNT_ORIGIN} from '../cloudflare/auth-origins.mjs';
import {vocalistOpportunities,VOCALIST_OPPORTUNITIES} from '../cloudflare/vocalist-opportunities.mjs';
// Update public cards only; the informational intro and the single subscriber
// entry stay in the published templates. No D1 access or application URLs.
for(const pt of [false,true]){
 const path='oportunidades/musica/'+(pt?'pt/':'')+'index.html';
 const old=fs.readFileSync(path,'utf8');
 const h=await (await vocalistOpportunities(new Request(ACCOUNT_ORIGIN+VOCALIST_OPPORTUNITIES+(pt?'?lang=pt':'')))).text();
 const first=h.indexOf('<section');
 if(first<0)throw Error('No current opportunities');
 const sections=h.slice(first,h.indexOf('</main>'));
 const guide=pt?' · <a href="#film">Cinema, TV e jogos</a> · <a href="#stu">Estúdio</a> · <a href="#stage">Palco</a> · <a href="#hot">Hotéis</a> · <a href="#air">Aviação</a> · <a href="#cruise">Cruzeiros</a>':' · <a href="#film">Film, TV and games</a> · <a href="#stu">Studio</a> · <a href="#stage">Stage</a> · <a href="#hot">Hotels</a> · <a href="#air">Aviation</a> · <a href="#cruise">Cruises</a>';
 fs.writeFileSync(path,old.replace(/(href="#cond">[^<]+<\/a>)(?: · <a href="#film">[\s\S]*?)?<\/p>/,(_,a)=>a+guide+'</p>')
 .replace(/<section[\s\S]+<\/main>/,()=>sections+'</main>'));
}

await generate();
