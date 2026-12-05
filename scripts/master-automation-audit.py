#!/usr/bin/env python3
"""Read-only GitHub Actions supervisor. No auto-merging, deployment or bot execution."""
import json, os, subprocess
from pathlib import Path
from urllib.parse import urlencode
from datetime import datetime, timezone

def gh(endpoint):
    result=subprocess.run(['gh','api',endpoint],capture_output=True,text=True,timeout=45,check=True)
    return json.loads(result.stdout)

repo=os.environ.get('GH_REPO','')
if not repo or '/' not in repo:
    raise SystemExit('GH_REPO must identify the current repository')
branch=gh(f'repos/{repo}').get('default_branch')
if not isinstance(branch,str) or not branch:
    raise SystemExit('Default branch could not be verified')
if os.environ.get('GITHUB_REF') != f'refs/heads/{branch}':
    raise SystemExit('Production audit must run from the default branch')

workflow_data=gh(f'repos/{repo}/actions/workflows?per_page=100')
workflows=workflow_data.get('workflows',[])
now=datetime.now(timezone.utc)
results=[]
critical=[]
non_production=[]
for workflow in workflows:
    name=workflow.get('name','')
    path=workflow.get('path','')
    status=workflow.get('state','unknown')
    if path.endswith('master-automation-audit.yml'):
        continue
    # GitHub keeps workflows registered from other branches and deleted paths.
    # Record them separately without letting their historical runs set production health.
    if not Path(path).is_file():
        non_production.append({'name':name,'path':path,'state':status})
        continue
    wid=workflow['id']
    query=urlencode({'branch':branch,'status':'completed','per_page':1})
    runs=gh(f'repos/{repo}/actions/workflows/{wid}/runs?{query}').get('workflow_runs',[])
    if any(run.get('head_branch')!=branch or run.get('status')!='completed' for run in runs):
        raise SystemExit('GitHub returned a run outside the verified audit scope')
    last=runs[0] if runs else None
    conclusion=last.get('conclusion') if last else None
    created=last.get('created_at') if last else None
    entry={'name':name,'path':path,'state':status,'last_conclusion':conclusion,'last_run':created,'last_url':last.get('html_url') if last else None}
    results.append(entry)
    if status != 'active':
        critical.append(f'{name}: state={status}')
    if conclusion in ('failure','timed_out','action_required'):
        critical.append(f'{name}: last run {conclusion}')
report={'checked_at':now.isoformat(),'scope':'Workflows defined on the checked-out default branch, latest completed run on that branch only; does not prove Cloudflare, payments, indexing or real matching','default_branch':branch,'registered_outside_checkout':non_production,'workflows_checked':len(results),'workflows':results,'issues':critical}
Path('master-automation-audit.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print(json.dumps({'workflows_checked':len(results),'outside_checkout':len(non_production),'issues':critical},ensure_ascii=False))
if critical:
    raise SystemExit('Master automation audit found issues')
