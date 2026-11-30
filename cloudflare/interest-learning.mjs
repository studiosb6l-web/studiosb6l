// Editorial relevance only. Never use for advertising selection or click optimization.
export function updateInterestWeight(previous,feedback,consent){
 if(consent!==true)return null;
 if(!['relevant','irrelevant'].includes(feedback))return null;
 const weight=typeof previous==='number'&&Number.isFinite(previous)?Math.max(-1,Math.min(1,previous)):0;
 return Math.max(-1,Math.min(1,weight*0.9+(feedback==='relevant'?0.15:-0.15)));
}
export function editorialRelevance(base,weights,consent){
 if(typeof base!=='number'||!Number.isFinite(base))return null;
 const score=Math.max(0,Math.min(1,base));
 if(consent!==true||!Array.isArray(weights))return score;
 const valid=weights.filter(w=>typeof w==='number'&&Number.isFinite(w)).slice(0,30);
 if(!valid.length)return score;
 const adjustment=valid.reduce((sum,w)=>sum+Math.max(-1,Math.min(1,w)),0)/valid.length;
 return Math.max(0,Math.min(1,score+adjustment*0.2));
}
