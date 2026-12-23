'use strict';
const roles={hebrew:'hebrewAudio',spanish:'spanishAudio',example:'exampleAudio'};
function createAudioReviewer({evaluate}){
 if(typeof evaluate!=='function')throw Error('Audio evaluation provider required');
 async function inspect(asset,expected,criterion){
 if(!asset||!Buffer.isBuffer(asset.bytes)||!asset.bytes.length)throw Error('Original audio required');
 const v=await evaluate({bytes:Buffer.from(asset.bytes),expected,criterion});
 if(!v||!['pass','fail','uncertain'].includes(v.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Incomplete audio verdict');
 return {decision:v.decision,evidence:v.evidence.trim()};
 }
 return {
 async reviewWord({word,assets}){
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid word');
 const result={evidenceByCriterion:{}};
 for(const [role,criterion] of Object.entries(roles)){
 const matches=assets.filter(a=>a.role===role);
 if(matches.length!==1)throw Error('Exactly one '+role+' audio required');
 const expected=role==='hebrew'?{language:'he',text:word[0]}:role==='spanish'?{language:'es',text:word[1]}:{language:'he',text:word[4]};
 const v=await inspect(matches[0],expected,criterion);
 result[criterion]=v.decision;result.evidenceByCriterion[criterion]=v.evidence;
 }
 return result;
 },
 async reviewDaily({words,asset}){
 if(!Array.isArray(words)||words.length!==20||words.some(w=>!Array.isArray(w)||w.length!==6||w.some(x=>typeof x!=='string'||!x.trim())))throw Error('Invalid daily vocabulary');
 if(asset?.role!=='daily')throw Error('Daily audio required');
 return inspect(asset,words.flatMap(w=>[{language:'he',text:w[0]},{language:'es',text:w[1]},{language:'he',text:w[0]},{language:'es',text:w[1]},{language:'he',text:w[4]}]),'daily');
 }
 };
}
module.exports={createAudioReviewer};
