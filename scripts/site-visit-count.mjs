/** Public snapshot from GA4's existing, consented canonical web pageviews.
 * Never called by site visitors. Produces aggregate JSON on stdout; does not publish it.
 */
import { createSign } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';

const publicBase = 11_297_355;
const property = '564438158';
const provider = 'https://analyticsdata.googleapis.com/v1beta/properties/'+property+':runReport';
const tokenURL = 'https://oauth2.googleapis.com/token';
const readScope = 'https://www.googleapis.com/auth/analytics.readonly';
const host = 'www.studiosb6l.com';
// Keep this deliberately narrower than the public site. Do not expand Analytics collection here.
export const consentedPaths = Object.freeze([
  '/', '/catalogue.html', '/obras/salve-regina/', '/obras/vivaldi/',
  '/en/works/salve-regina/', '/en/works/vivaldi/', '/instrumentos/',
  '/concertos/', '/concertos/barcelona/', '/concertos/lisboa/',
]);

function isoDate(value) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
function datesInWindow(activationDate, throughDate, timeZone, now) {
  if(!isoDate(activationDate)||!isoDate(throughDate)||activationDate>throughDate)throw Error('Invalid fixed snapshot interval.');
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(({type,value})=>[type,value]));
  const date=new Date(parts.year+'-'+parts.month+'-'+parts.day+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()-3);
  if(throughDate>date.toISOString().slice(0,10))throw Error('Cutoff must allow two full days after the reported interval.');
}
const exact=(fieldName,value)=>({filter:{fieldName,stringFilter:{matchType:'EXACT',caseSensitive:true,value}}});
export function reportBody(activationDate,throughDate) {
  if(!isoDate(activationDate)||!isoDate(throughDate)||activationDate>throughDate)throw Error('Invalid report dates.');
  return {
    dateRanges:[{startDate:activationDate,endDate:throughDate}],
    metrics:[{name:'screenPageViews'}],
    dimensionFilter:{andGroup:{expressions:[
      exact('hostName',host),
      exact('eventName','page_view'),
      {filter:{fieldName:'pagePath',inListFilter:{values:consentedPaths,caseSensitive:true}}},
    ]}},
    keepEmptyRows:true,
  };
}
function pageViews(value) {
  return Number.isSafeInteger(value)&&value>=0&&Number.isSafeInteger(publicBase+value);
}
export function parseReport(report,timeZone) {
  const {metadata,metricHeaders,dimensionHeaders,rows}=report??{};
  if(metadata?.timeZone!==timeZone||metadata?.subjectToThresholding===true||
      metadata?.dataLossFromOtherRow||metadata?.samplingMetadatas?.length||metadata?.dataTruncationReasons?.length||metadata?.emptyReason||
      metricHeaders?.length!==1||metricHeaders[0].name!=='screenPageViews'||dimensionHeaders?.length||
      report.rowCount!==1||rows?.length!==1||rows[0].dimensionValues?.length||
      rows[0].metricValues?.length!==1)throw Error('Analytics result could not be verified.');
  const value=rows[0].metricValues[0]?.value;
  if(typeof value!=='string'||!/^\d+$/.test(value)||!pageViews(Number(value)))throw Error('Invalid analytics aggregate.');
  return Number(value);
}
export function stageSnapshot({report,activationDate,throughDate,timeZone,previous,now=new Date()}) {
  if(typeof timeZone!=='string'||!timeZone)throw Error('Confirmed Analytics property timezone required.');
  datesInWindow(activationDate,throughDate,timeZone,now);
  const count=parseReport(report,timeZone);
  if(previous!=null) {
    if(previous.schema!==1||previous.activationDate!==activationDate||
       !isoDate(previous.throughDate)||previous.throughDate<activationDate||!pageViews(previous.pageViews))throw Error('Invalid previous snapshot.');
    if(throughDate<previous.throughDate||count<previous.pageViews)throw Error('Aggregate went backwards; retain previous snapshot and review.');
  }
  return {schema:1,activationDate,throughDate,pageViews:count};
}
async function tokenFor(serviceAccount,network) {
  const creds=JSON.parse(serviceAccount);
  const {client_email,private_key}=creds??{};
  if(typeof client_email!=='string'||!client_email.endsWith('.gserviceaccount.com')||
    typeof private_key!=='string'||!private_key.startsWith('-----BEGIN PRIVATE KEY-----'))throw Error('Missing read-only credentials.');
  const now=Math.floor(Date.now()/1_000);
  const b64=part=>Buffer.from(JSON.stringify(part)).toString('base64url');
  const head=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:client_email,aud:tokenURL,iat:now,exp:now+300,scope:readScope});
  const jwt=head+'.'+createSign('RSA-SHA256').update(head).sign(private_key,'base64url');
  const response=await network(tokenURL,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12_000),
    body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),
  });
  if(!response.ok)throw Error('Analytics authorization unavailable.');
  const token=(await response.json())?.access_token;
  if(typeof token!=='string'||!token)throw Error('Analytics authorization unavailable.');
  return token;
}
export async function readReport({serviceAccount,bearer,activationDate,throughDate},network=fetch) {
  const body=reportBody(activationDate,throughDate);
  const accessToken=bearer||await tokenFor(serviceAccount,network);
  const r=await network(provider,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12_000),
    headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
    body:JSON.stringify(body),
  });
  if(!r.ok)throw Error('Analytics report unavailable.');
  return r.json();
}

async function main() {
  const [activationDate,throughDate,timeZone,previousFile]=process.argv.slice(2);
  const env=process.env;
  if(!env.SITE_VISITS_GA4_ACCESS_TOKEN&&!env.SITE_VISITS_GA4_SERVICE_ACCOUNT)throw Error('Analytics credential unavailable.');
  datesInWindow(activationDate,throughDate,timeZone,new Date());
  const previous=previousFile?JSON.parse(await readFile(previousFile,'utf8')):null;
  const report=await readReport({serviceAccount:env.SITE_VISITS_GA4_SERVICE_ACCOUNT,bearer:env.SITE_VISITS_GA4_ACCESS_TOKEN,activationDate,throughDate});
  process.stdout.write(JSON.stringify(stageSnapshot({report,activationDate,throughDate,timeZone,previous}))+'\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{
  // Never emit the service-account key, access token or raw provider response to CI logs.
  process.stderr.write('Snapshot unavailable; keep the last published, verified file.\n');
  process.exitCode=1;
});
