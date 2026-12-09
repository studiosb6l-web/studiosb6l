import {tonalIssues} from './som2030-tonal-qa.mjs';
import {renderSom2030,waveEnvelope,suggestTonalReduction} from './som2030-dsp.mjs';
self.onmessage=({data})=>{
 try{
  const result=data.repair?suggestTonalReduction(data.channels,data.repair,data.info):renderSom2030(data.channels,{intensity:data.intensity,progress:value=>self.postMessage({progress:value})});
  result.tonalIssues=tonalIssues(data.original||data.channels,result.channels);
  result.waveform=waveEnvelope(result.channels);
  self.postMessage({result},result.channels.map(x=>x.buffer));
 }catch(e){self.postMessage({error:String(e?.message||e)});}
};
