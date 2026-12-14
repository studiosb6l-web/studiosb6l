const CANONICAL='https://www.studiosb6l.com/mesa-de-stems/';
const CAMPAIGN='mesa_teste_gratuito';
const SOURCES=new Map([['whatsapp','messaging'],['youtube','video'],['tiktok','social'],['facebook','social'],['instagram','social']]);
const EVENTS=new Set(['mesa_landing_view','mesa_trial_cta_click','mesa_trial_completed']);

export function mesaCampaignLink(source) {
 const medium=SOURCES.get(source);
 if(!medium)return null;
 const u=new URL(CANONICAL);
 u.search=new URLSearchParams({utm_source:source,utm_medium:medium,utm_campaign:CAMPAIGN});
 return u.href;
}

export function readMesaCampaign(search) {
 const p=new URLSearchParams(search);
 if(['utm_source','utm_medium','utm_campaign'].some(k=>p.getAll(k).length!==1))return null;
 const source=p.get('utm_source'),medium=SOURCES.get(source);
 if(!medium||p.get('utm_medium')!==medium||p.get('utm_campaign')!==CAMPAIGN)return null;
 return {campaign_source:source,campaign_medium:medium,campaign_name:CAMPAIGN};
}

export function mesaLaunchMeasurement({name,campaign,consented,startedOrDone}) {
 if(consented!==true||!EVENTS.has(name)||campaign?.campaign_name!==CAMPAIGN||
    !SOURCES.has(campaign.campaign_source)||SOURCES.get(campaign.campaign_source)!==campaign.campaign_medium)return null;
 if(name==='mesa_trial_completed'&&startedOrDone!=='confirmed_success')return null;
 // Explicitly build an allowlisted payload. Never include a URL query, name,
 // email, account, file name, audio, project ID or verification token.
 return {event:name,tool:'mesa',campaign_source:campaign.campaign_source,
         campaign_medium:campaign.campaign_medium,campaign_name:CAMPAIGN};
}
