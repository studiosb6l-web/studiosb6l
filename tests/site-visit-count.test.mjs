import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { consentedPaths, reportBody, stageSnapshot, readReport } from '../scripts/site-visit-count.mjs';

const activationDate='2026-12-18',throughDate='2026-12-22',timeZone='Europe/Madrid',now=new Date('2026-12-25T12:00:00Z');
const report=(value='41')=>({
  metadata:{timeZone,subjectToThresholding:false},
  metricHeaders:[{name:'screenPageViews'}],rowCount:1,rows:[{metricValues:[{value}]}],
});
const options={activationDate,throughDate,timeZone,now};
test('limits reports to existing canonical opted-in page views without returning dimensions',()=>{
  const body=reportBody(activationDate,throughDate);
  assert.deepEqual(body.dateRanges,[{startDate:activationDate,endDate:throughDate}]);
  assert.deepEqual(body.metrics,[{name:'screenPageViews'}]);
  assert.ok(!('dimensions' in body));
  const [host,event,path]=body.dimensionFilter.andGroup.expressions.map(x=>x.filter);
  assert.equal(host.stringFilter.value,'www.studiosb6l.com');
  assert.equal(event.stringFilter.value,'page_view');
  assert.deepEqual(path.inListFilter.values,consentedPaths);
  // Assert this in the full repo (the module itself has no legacy frontend dependency).
  try{
    const source=readFileSync('assets/analytics-consent.js','utf8');
    const paths=source.match(/originalAnalyticsPages=new Set\(\[([\s\S]*?)\]\)/)?.[1].match(/'([^']+)'/g)?.map(v=>v.slice(1,-1));
    assert.deepEqual(paths,consentedPaths);
  }catch(err){if(err.code!=='ENOENT')throw err;}
});
test('accepts a verified exact count and outputs no sensitive/provider information',()=>{
  assert.deepEqual(stageSnapshot({...options,report:report()}),{schema:1,activationDate,throughDate,pageViews:41});
  assert.equal(stageSnapshot({...options,report:report('0')}).pageViews,0);
  assert.equal(stageSnapshot({...options,report:{...report(),metadata:{timeZone}}}).pageViews,41);
});
test('rejects sampled, thresholded, empty, wrong-date, wrong-metric, and regressive data',()=>{
  for(const metadata of [{timeZone:'UTC'},{timeZone,subjectToThresholding:true},{timeZone,emptyReason:'empty'},{timeZone,samplingMetadatas:[{}]},{timeZone,dataTruncationReasons:[{}]}])
    assert.throws(()=>stageSnapshot({...options,report:{...report(),metadata}}));
  for(const value of ['','-23','9007199254740991','23.4'])assert.throws(()=>stageSnapshot({...options,report:report(value)}));
  for(const date of ['2026-12-23','2026-02-30','2026-12-17'])assert.throws(()=>stageSnapshot({...options,throughDate:date,report:report()}));
  assert.throws(()=>stageSnapshot({...options,report:report(),timeZone:'UTC'}));
  const previous=stageSnapshot({...options,report:report('81')});
  assert.throws(()=>stageSnapshot({...options,previous,report:report()}));
});
test('uses bounded isolated report authentication and never retries or writes if provider errors',async()=>{
  let calls=0;
  const mock=async(url,request)=>{
    calls++;assert.ok(url.endsWith(':runReport'));assert.equal(request.method,'POST');
    assert.equal(request.redirect,'error');assert.equal(request.headers.Authorization,'Bearer mock');
    assert.ok(request.signal);
    return {ok:false};
  };
  await assert.rejects(readReport({...options,bearer:'mock'},mock));
  assert.equal(calls,1);
});
