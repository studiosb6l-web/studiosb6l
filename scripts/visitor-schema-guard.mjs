// Strict schema compatibility check; no I/O or production mutations.
export function validateVisitorSchema(schema,baselines){
const normalize=s=>s.replace(/IF NOT EXISTS/ig,'').replace(/"/g,'').replace(/\s+/g,'').replace(/;$/,'').toLowerCase();
const schemaStates=[];
for(const table of ['accounts','sessions']){
 const expected=baselines[table];
 const actual=schema.find(r=>r.name===table&&r.type==='table')?.sql;
 if(!expected||!actual)throw Error('Account schema unavailable: '+table);
 const extended=expected.replace("'student','owner'","'student','visitor','owner'");
 if(normalize(actual)===normalize(expected))schemaStates.push('old');else if(normalize(actual)===normalize(extended))schemaStates.push('visitor');else throw Error('Account schema differs from the tested baseline: '+table);
 const allowed=table==='accounts'?['idx_accounts_role']:['idx_sessions_user_id','idx_sessions_expires_at'];
 if(schema.some(r=>r.tbl_name===table&&r.type!=='table'&&(!allowed.includes(r.name)||r.type!=='index')))throw Error('Unexpected account indexes/triggers; migration stopped');
}
if(new Set(schemaStates).size!==1)throw Error('Mixed schema versions require inspection');
const migrationNeeded=schemaStates[0]==='old';
if(migrationNeeded&&schema.some(r=>r.sql&&/references\s+["`\[]?(accounts|sessions)/i.test(r.sql)&&/on\s+delete\s+(cascade|restrict|set)/i.test(r.sql)))throw Error('Parent-table deletion actions require a separately tested migration');
return migrationNeeded;
}
