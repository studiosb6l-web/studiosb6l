import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectFeatured,paidOpportunityPrompt} from '../assets/newsletter-featured.mjs';

const now=Date.parse('2026-12-03T18:00Z');
const base={id:'official-verified-listing',title:'Vocalistas',city:'Orlando',country:'Estados Unidos',countryCode:'US',source:'Disney Live Entertainment',sourceUrl:'https://www.disneycareers.com/en/auditions',verified:true,expiresAt:'2026-12-11T23:00Z'};
const feed=(...items)=>({enabled:true,items});
test('only Disney, Warner and confirmed Hollywood-area opportunities are featured',()=>{
 const rows=selectFeatured(feed(
  base,
  {...base,id:'official-warner-listing',source:'Warner Bros. Discovery',sourceUrl:'https://careers.wbd.com/jobs',city:'Madrid',country:'Espanha',countryCode:'ES'},
  {...base,id:'official-hollywood-listing',source:'Actual production',sourceUrl:'https://studio.example/jobs',city:'Los Angeles'},
  {...base,id:'official-australian-listing',source:'Orchestra',sourceUrl:'https://orchestra.example/jobs',city:'Perth',country:'Austrália',countryCode:'AU'},
  {...base,id:'official-orlando-hollywood',source:'Some Hollywood listing',sourceUrl:'https://unrelated.example/jobs'}
 ),now);
 assert.deepEqual(rows.map(x=>x.brand),['Disney','Warner','Hollywood']);
 assert.equal(rows[0].city,'Orlando');
});
test('expired, unverified, misleading hosts and malformed or duplicate IDs cannot fill the panel',()=>{
 const other={...base,id:'official-evading-source'};
 const rows=selectFeatured(feed(base,base,{...other,verified:false},{...other,expiresAt:'2026-12-01T10:00Z'},
 {...other,sourceUrl:'https://www.disneycareers.com.unrelated.example/jobs'},
 {...other,id:'official-hostile?id=any'},{...other,sourceUrl:'http://www.disneycareers.com/jobs'},
 {...other,sourceUrl:'https://name@www.disneycareers.com/jobs'}
 ),now);
 assert.deepEqual(rows.map(x=>x.id),[base.id]);
 assert.deepEqual(selectFeatured({enabled:false,items:[base]},now),[]);
});
test('the original signup appears once and the new panel is next to it, hidden until verified data loads',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.equal((html.match(/sibforms\.com\/v2\/serve/g)||[]).length,1);
 assert.match(html,/<div class="b6l-news-split">\s*<section id="newsletter-entry"[\s\S]*?<\/section>\s*<aside[^>]*data-featured-opportunities hidden/);
 assert.match(html,/src="\/assets\/newsletter-featured\.mjs"/);
 assert.match(html,/newsletter-featured\.css/);
});

test('the fee and PRO prompt appear only after explicit rollout with a sanitized teaser',()=>{
 const locked={...base,sourceUrl:undefined,featureBrand:'Disney',memberAccess:'pro'};
 const disabled=feed(locked);
 assert.deepEqual(selectFeatured(disabled,now),[]);
 assert.equal(paidOpportunityPrompt(disabled,locked,'pt'),null);
 const active={...disabled,memberDetailsAvailable:true};
 assert.equal(selectFeatured(active,now)[0].memberAccess,'pro');
 assert.match(paidOpportunityPrompt(active,locked,'pt')[0],/2,99 €.*PRO ativo/);
 assert.equal(paidOpportunityPrompt(active,{...locked,memberAccess:null},'pt'),null);
 assert.deepEqual(selectFeatured({...active,items:[{...locked,sourceUrl:base.sourceUrl}]},now),[]);
});
