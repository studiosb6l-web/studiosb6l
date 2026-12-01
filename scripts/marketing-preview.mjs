import { readFileSync } from 'node:fs';
import { planMarketing } from '../config/marketing-planner.mjs';
const read = name => JSON.parse(readFileSync(new URL('../config/'+name+'.json',import.meta.url),'utf8'));
const drafts = planMarketing(read('marketing-markets'),read('marketing-campaigns'),read('marketing-launch-copy'));
const byCountry = {};
for (const draft of drafts) byCountry[draft.country] = (byCountry[draft.country] ?? 0) + 1;
console.log(JSON.stringify({mode:'draft',publicationEnabled:false,paidSpendEnabled:false,plannedDrafts:drafts.length,byCountry,actualVisits:null,actualRegistrations:null,actualRevenue:null},null,2));
