// Temporary isolated Cloudflare Build for login QA only. Never deploy with the root config.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const name="b6l-login-qa-20261227-isolated";
const origin="https://b6l-login-qa-20261227-isolated.studiosb6l.workers.dev";
const originFile='cloudflare/auth-origins.mjs';
const old='https://studiosb6l-artists-api.studiosb6l.workers.dev';
const source=readFileSync(originFile,'utf8');
assert.equal(source.split(old).length,2,'Unexpected auth origin; refuse deployment');
writeFileSync(originFile,source.replace(old,origin));
writeFileSync('cloudflare/qa-login-only.mjs',`import app from './artists-api-entry.mjs';
const allowed=new Set(['/conta/','/api/auth/login','/api/auth/session','/api/auth/account-overview','/api/auth/logout']);
export default {fetch(request,env,ctx){const u=new URL(request.url);return u.origin===${JSON.stringify(origin)}&&allowed.has(u.pathname)?app.fetch(request,env,ctx):new Response('Not found',{status:404});}};`);
const config={name,account_id:'8ada1c4a636906c35b369d4d682f6d4e',main:'cloudflare/qa-login-only.mjs',compatibility_date:'2026-11-19',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false,d1_databases:[{binding:'DB',database_name:name,database_id:'72312f5e-1d84-480a-804b-d7c4847eded7'}],vars:{LOGIN_ENABLED:'true',VISITOR_ENABLED:'true',REGISTRATION_ENABLED:'false'},ratelimits:[{name:'AUTH_RATE_LIMIT',namespace_id:'2749258173',simple:{limit:10,period:60}}]};
assert(!JSON.stringify(config).includes('f53175d9-50a7-4b6a-a868-1b10c997efc8'),'Production DB forbidden');
writeFileSync('wrangler.login-qa.json',JSON.stringify(config,null,2));
console.log('Prepared dedicated Worker and test-only D1; no production bindings.');
