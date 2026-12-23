'use strict';
const vowel=/[\u05b0-\u05bb\u05c7]/u;
function createSentenceNiqqud({evaluate}){
 if(typeof evaluate!=='function')throw Error('Independent contextual evaluator required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid lexical record');
 const sentence=word[4].normalize('NFC');
 const tokens=sentence.match(/[\u05d0-\u05ea][\u05d0-\u05ea\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]*/gu)||[];
 if(!tokens.length)return {decision:'fail',evidence:'No Hebrew tokens'};
 const missing=tokens.filter(t=>!vowel.test(t));
 if(missing.length)return {decision:'fail',evidence:'Tokens without vowel marks: '+missing.join(', ')};
 const v=await evaluate({sentence,tokens:[...tokens],translation:word[5]});
 if(!['pass','fail','uncertain'].includes(v?.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Missing contextual evidence');
 return {decision:v.decision,evidence:v.evidence};
 };
}
module.exports={createSentenceNiqqud};
