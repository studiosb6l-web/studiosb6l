import importlib.util
import unittest
from datetime import datetime, timezone
from pathlib import Path

spec=importlib.util.spec_from_file_location('supervisor',Path(__file__).parents[1]/'scripts/hive-supervisor.py')
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
now=datetime(2026,12,2,14,tzinfo=timezone.utc)
def run(**patch):
 return dict(head_branch='main',event='schedule',status='completed',conclusion='success',created_at='2026-12-02T13:00:00Z',html_url='https://github.com/example/repo/actions/runs/1',**patch)
class ExecutionEvidence(unittest.TestCase):
 def test_active_registration_is_not_execution(self):
  self.assertEqual(module.execution_evidence([],now,4)['health'],'missing-run')
 def test_pr_success_cannot_mask_missing_scheduled_execution(self):
  row=run();row.update(event='pull_request',head_branch='feature')
  self.assertEqual(module.execution_evidence([row],now,4)['health'],'missing-run')
 def test_manual_run_cannot_mask_missing_schedule(self):
  row=run();row['event']='workflow_dispatch'
  self.assertEqual(module.execution_evidence([row],now,4)['health'],'missing-run')
 def test_success_and_staleness(self):
  self.assertEqual(module.execution_evidence([run()],now,4)['health'],'recent-success')
  row=run();row['created_at']='2026-12-01T13:00:00Z'
  self.assertEqual(module.execution_evidence([row],now,4)['health'],'stale')
 def test_failure_is_not_hidden_by_older_success(self):
  row=run();row.update(conclusion='failure',created_at='2026-12-02T13:30:00Z')
  self.assertEqual(module.execution_evidence([run(),row],now,4)['health'],'failed')
 def test_running_without_any_success_is_unverified(self):
  row=run();row.update(status='in_progress',conclusion=None)
  self.assertEqual(module.execution_evidence([row],now,4)['health'],'unverified')
 def test_bad_and_future_timestamps_do_not_pass(self):
  for date in ['invalid','2026-12-03T00:00:00Z']:
   row=run();row['created_at']=date
   self.assertNotEqual(module.execution_evidence([row],now,4)['health'],'recent-success')
 def test_event_driven_workflow_has_no_schedule_sla(self):
  self.assertEqual(module.execution_evidence([],now)['health'],'not-run')
  row=run();row.update(event='push',created_at='2026-01-01T00:00:00Z')
  self.assertEqual(module.execution_evidence([row],now)['health'],'recent-success')
if __name__=='__main__':unittest.main()
