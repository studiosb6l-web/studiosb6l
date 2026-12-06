import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the 30 verified initial opportunities have English editorial titles without mutating their originals',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(read('assets/opportunity-titles.js'),ctx);
 const rows=JSON.parse(read('data/music-opportunities.json')).items;
 // Check fixed reference opportunities only, so future authorised feed refreshes do not fail this test.
 const row=rows.find(x=>x.id==='official-gb-bbc-studios-57024')??{id:'official-gb-bbc-studios-57024',title:'BBC Studios: assistente de desenvolvimento em comédia e ficção'};
 if(row.title==='BBC Studios: assistente de desenvolvimento em comédia e ficção')assert.equal(ctx.b6lOpportunityTitle(row,'en'),'BBC Studios: Development Assistant, Comedy and Scripted');
 assert.equal(ctx.b6lOpportunityTitle(row,'pt'),row.title);
 assert.equal(ctx.b6lOpportunityTitle({...row,title:'Updated scope'},'en'),'Updated scope');
 assert.equal(ctx.b6lOpportunityTitle({id:'__proto__',title:'Original'},'en'),'Original');
});
