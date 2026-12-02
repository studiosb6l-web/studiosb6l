import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesOpportunityPreferences as match} from '../cloudflare/opportunity-preference-filter.mjs';
import {selectProfessionalOpportunities as select} from '../cloudflare/professional-opportunity-delivery.mjs';
import {normalizeAuthorizedFeed} from '../cloudflare/professional-opportunity-ingestion.mjs';
const item={id:'one',title:'Opera audition',type:'offer',country:'PT',languages:['pt','en'],opportunityTypes:['Auditions'],public:true,status:'verified',sourceAuthorized:true,url:'https://example.org/a',expiresAt:2000,sectors:['singer']};
test('country aliases, source languages and opportunity types narrow results',()=>{
 assert.equal(match(item,{countries:['Portugal'],languages:['English'],opportunityTypes:['auditions']}),true);
 for(const prefs of [{countries:['Spain']},{languages:['French']},{opportunityTypes:['Scholarships']}])assert.equal(match(item,prefs),false);
 assert.equal(match({...item,languages:undefined},{languages:['en']}),false);
 assert.equal(match(item,{}),true);
});
test('professional preferences apply without bypassing consent or plan limits',()=>{
 const p={kind:'singer',country:'PT',workMode:'both',matchingConsent:true,services:[],seeking:[],details:{},languages:['Português'],preferredCountries:['Portugal'],opportunityTypes:['Auditions']};
 assert.equal(select(p,[item],null,1000).length,1);
 for(const patch of [{languages:['de']},{preferredCountries:['ES']},{opportunityTypes:['Festivals']},{matchingConsent:false}])assert.equal(select({...p,...patch},[item],null,1000).length,0);
 const foreign={...item,id:'foreign',country:'ES',remote:true};
 assert.equal(select({...p,preferredCountries:['Spain']},[foreign],null,1000).length,0);
});
test('trusted ingestion preserves bounded metadata and drops unsafe values',()=>{
 const source={id:'official',authorized:true,allowedOrigins:['https://example.org']};
 const [row]=normalizeAuthorizedFeed([{...item,city:' <Lisboa>\u0000 ',languages:['pt','pt','<script>','x'.repeat(101)]}],source,1000);
 assert.equal(row.city,'Lisboa');assert.deepEqual(row.languages,['pt']);assert.deepEqual(row.opportunityTypes,['Auditions']);
 assert.deepEqual(normalizeAuthorizedFeed([item],{...source,authorized:false},1000),[]);
});

test('Swedish country names match the source country code',()=>{for(const country of ['Suécia','Sweden','Sverige','Suède','Schweden'])assert.equal(match({...item,country:'SE'},{countries:[country]}),true);});
