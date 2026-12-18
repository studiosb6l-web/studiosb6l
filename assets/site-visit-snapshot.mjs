/** Same static aggregate contract for public reference+views and private views-from-zero. */
export const SITE_VISIT_SNAPSHOT = '/assets/site-visit-count.json';
export const SITE_VISIT_REFERENCE = 11_297_355;

function isoDay(value) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;
  const date=new Date(value+'T00:00:00.000Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}

export function parseSiteVisitSnapshot(input, now=new Date()) {
  if(input?.schema!==1)return null;
  const {activationDate,throughDate,pageViews}=input;
  if(!isoDay(activationDate)||!isoDay(throughDate)||activationDate>throughDate||
      throughDate>=now.toISOString().slice(0,10)||
      !Number.isSafeInteger(pageViews)||pageViews<0||
      !Number.isSafeInteger(SITE_VISIT_REFERENCE+pageViews))return null;
  return {activationDate,throughDate,pageViews};
}
