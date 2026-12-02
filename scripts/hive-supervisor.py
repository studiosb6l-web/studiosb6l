#!/usr/bin/env python3
"""Read-only workflow coverage and execution evidence; never proof of live delivery."""
import json, os, subprocess
from datetime import datetime, timezone
from pathlib import Path

GROUPS={
 'search_discovery':['global-search-performance.yml','opportunity-intelligence.yml'],
 'professional_matching':['global-matching-regression.yml','solution-proposals.yml'],
 'competitor_research':['competitor-intelligence.yml'],
 'seo_indexation':['indexnow.yml','seo-health.yml','seo-content-audit.yml','publish-artist-sitemap.yml'],
 'site_reliability':['hourly-production-monitor.yml','platform-health.yml'],
 'artists_content':['build-artists.yml','music-news.yml','youtube-videos.yml','update-studio-live.yml'],
 'application':['android-app.yml'],
 'master_supervision':['master-automation-audit.yml']
}
# Maximum age includes scheduler delays. Event-driven workflows have no age SLA.
MAX_AGE_HOURS={
 'global-search-performance.yml':9,'opportunity-intelligence.yml':9,
 'global-matching-regression.yml':9,'solution-proposals.yml':9,
 'competitor-intelligence.yml':30,'seo-health.yml':30,
 'seo-content-audit.yml':192,'hourly-production-monitor.yml':4,
 'platform-health.yml':30,'music-news.yml':4,
 'update-studio-live.yml':4,'master-automation-audit.yml':6
}
def execution_evidence(runs,now,max_age_hours=None):
 # Never count PR checks or another branch as production automation evidence.
 runs=[r for r in runs if r.get('head_branch')=='main' and r.get('event') in ('schedule','push','workflow_dispatch')]
 if max_age_hours is not None:
  runs=[r for r in runs if r.get('event')=='schedule']
 if not runs:return {'health':'missing-run' if max_age_hours is not None else 'not-run','last_run':None}
 runs=sorted(runs,key=lambda r:r.get('created_at',''),reverse=True)
 latest=runs[0]
 evidence={'health':'unknown','last_run':{k:latest.get(k) for k in ('id','event','status','conclusion','created_at','html_url','head_sha')}}
 if latest.get('conclusion') in ('failure','timed_out','action_required','startup_failure'):
  evidence['health']='failed';return evidence
 success=next((r for r in runs if r.get('status')=='completed' and r.get('conclusion')=='success'),None)
 if not success:
  evidence['health']='unverified';return evidence
 try:
  age=(now-datetime.fromisoformat(success['created_at'].replace('Z','+00:00'))).total_seconds()/3600
 except (KeyError,ValueError,TypeError):return evidence
 evidence['last_success_url']=success.get('html_url')
 evidence['last_success_age_hours']=round(age,2)
 evidence['health']='recent-success' if age>=0 and (max_age_hours is None or age<=max_age_hours) else 'stale'
 return evidence

def get(path):
 p=subprocess.run(['gh','api',path],capture_output=True,text=True,timeout=40,check=True)
 return json.loads(p.stdout)
def main():
 repo=os.environ['GH_REPO']
 data=get('repos/'+repo+'/actions/workflows?per_page=100')
 workflows=data['workflows']
 by_path={w['path'].split('/')[-1]:w for w in workflows}
 now=datetime.now(timezone.utc)
 coverage={}
 issues=[]
 dependency_alerts=[]
 if data.get('total_count',len(workflows))>len(workflows):issues.append('Incomplete workflow inventory')
 for area,expected in GROUPS.items():
  entries=[]
  for name in expected:
   w=by_path.get(name)
   state=w['state'] if w else 'missing'
   entry={'workflow':name,'state':state,'source_present':Path('.github/workflows',name).is_file()}
   if state!='active' or not entry['source_present']:issues.append(area+': '+name+' missing, inactive or absent from main')
   if w and entry['source_present']:
    ttl=MAX_AGE_HOURS.get(name)
    query='?branch=main&per_page=10'+('&event=schedule' if ttl is not None else '')
    try:
     runs=get(f"repos/{repo}/actions/workflows/{w['id']}/runs"+query)['workflow_runs']
     entry.update(execution_evidence(runs,now,ttl))
    except (subprocess.SubprocessError,KeyError,ValueError):entry['health']='unavailable'
    if entry['health'] not in ('recent-success','not-run'):
     message=area+': '+name+' '+entry['health']
     # The master audits this supervisor too. Record its failed result without
     # creating a self-sustaining cycle of the two audits failing each other.
     if area=='master_supervision' and entry['health']=='failed':dependency_alerts.append(message)
     else:issues.append(message)
   entries.append(entry)
  coverage[area]=entries
 report={'time_utc':now.isoformat(),'scope':'GitHub main workflow executions only; audits and tests are not collectors or proof of live matching, deliveries or payments','live_delivery_verified':False,'groups':coverage,'issues':issues,'dependency_alerts':dependency_alerts,'total_workflows':len(workflows)}
 Path('hive-supervisor-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 print(json.dumps({'total_workflows':len(workflows),'areas':len(coverage),'issues':issues,'dependency_alerts':dependency_alerts},ensure_ascii=False))
 if issues:raise SystemExit('Missing, failed, stale or unverified automation')

if __name__=='__main__':main()
