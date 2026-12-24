'use strict';
const normalize=s=>s.normalize('NFC');
const strip=s=>s.normalize('NFD').replace(/\p{M}/gu,'');
function createDictaSentenceAdapter({predict}){
  if(typeof predict!=='function')throw Error('Missing Dicta inference provider');
  return async function review({word}){
    if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid word');
    const candidate=normalize(word[4]), source=strip(candidate);
    if(!/[\u05d0-\u05ea]/u.test(source))throw Error('Missing Hebrew sentence');
    const prediction=await predict(source);
    if(typeof prediction!=='string'||!prediction.trim()||strip(prediction)!==source)throw Error('Dicta changed source text or returned invalid output');
    const matches=normalize(prediction)===candidate;
    return {decision:matches?'pass':'uncertain',evidence:JSON.stringify({provider:'DictaBERT',revision:'d311fbf7c403e50b040440e4859ac78064d025d0',candidate,prediction,scope:'sentence vocalization agreement only',matches})};
  };
}
module.exports={createDictaSentenceAdapter};
