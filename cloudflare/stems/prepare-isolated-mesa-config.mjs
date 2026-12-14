// Offline config assembler. It never invokes Wrangler, contacts an API, or edits a production deployment.
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const [outArg,id]=process.argv.slice(2);
if(!outArg||!/^[-a-f0-9]{36}$/.test(id??'')||
 ['f53175d9-50a7-4b6a-a868-1b10c997efc8','00000000-0000-4000-8000-000000000001','e307160f-1745-4dcd-89a6-aef18ab10070'].includes(id))throw Error('Use the separate confirmed Mesa hosted-pilot D1 only');
const out=resolve(outArg);mkdirSync(out,{recursive:true});
const assets=join(out,'trial-assets');mkdirSync(assets,{recursive:true});
for(const f of ['trial.css','trial.html','trial.js'])copyFileSync(join(here,'hosted-pilot-client',f),join(assets,f));
const gateway=readFileSync(join(here,'hosted-pilot-gateway.wrangler.example.toml'),'utf8')
 .replace('./client',assets).replace('"hosted-pilot-gateway.mjs"',JSON.stringify(join(here,'hosted-pilot-gateway.mjs')))
 .replace('CONFIRMED_ISOLATED_ACCOUNT_DB','studiosb6l-mesa-hosted-pilot-qa')
 .replace('00000000-0000-4000-8000-000000000001',id)
 .replace('MESA_QA_EMAIL_READY = "false"',`MESA_QA_EMAIL_READY = "false"
MESA_QA_SENDER = "confirmacao@mesa-qa.studiosb6l.com"
MESA_QA_VERIFIED_RECIPIENT = "studiosb6l@gmail.com"`);
const processor=readFileSync(join(here,'hosted-pilot.wrangler.example.toml'),'utf8')
 .replace('"hosted-pilot-worker.mjs"',JSON.stringify(join(here,'hosted-pilot-worker.mjs')))
 .replace('database_name = "studiosb6l-mesa-ensaio"','database_name = "studiosb6l-mesa-hosted-pilot-qa"')
 .replace('REPLACE_WITH_CONFIRMED_ISOLATED_QA_D1_ID',id);
for(const [f,s] of [['gateway.toml',gateway],['processor.toml',processor]])writeFileSync(join(out,f),s,{flag:'wx'});
