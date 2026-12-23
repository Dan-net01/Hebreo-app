'use strict';
const groups=[['translation','niqqud','grammar','example','level'],['image'],['hebrewAudio','spanishAudio','exampleAudio']];
function createCombinedReviewer({linguistic,visual,audio}){
 if(typeof linguistic!=='function'||typeof visual!=='function'||typeof audio?.reviewWord!=='function'||typeof audio?.reviewDaily!=='function')throw Error('All independent evaluation providers required');
 return {
 async reviewWord({word,assets}){
 const input={word,assets};
 const providers=[()=>linguistic({word:[...word]}),()=>visual(structuredCloneInput(input)),()=>audio.reviewWord(structuredCloneInput(input))];
 const result={evidenceByCriterion:{}};
 for(let i=0;i<providers.length;i++){
 const v=await providers[i]();
 for(const k of groups[i]){
 const evidence=v?.evidenceByCriterion?.[k];
 if(!['pass','fail','uncertain'].includes(v?.[k])||typeof evidence!=='string'||!evidence.trim())throw Error('Incomplete review: '+k);
 result[k]=v[k];result.evidenceByCriterion[k]=evidence.trim();
 }
 if(groups[i].some(k=>result[k]!=='pass'))throw Error('Review blocked: '+groups[i].filter(k=>result[k]!=='pass').join(', '));
 }
 result.evidence=Object.entries(result.evidenceByCriterion).map(([k,v])=>k+': '+v).join('\n');
 return result;
 },
 async reviewDaily({words,asset}){return audio.reviewDaily({words:words.map(w=>[...w]),asset:{...asset,bytes:Buffer.from(asset.bytes)}});}
 };
}
function structuredCloneInput({word,assets}){return {word:[...word],assets:assets.map(a=>({...a,bytes:Buffer.from(a.bytes)}))};}
module.exports={createCombinedReviewer};
