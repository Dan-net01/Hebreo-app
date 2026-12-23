'use strict';
const {criteria}=require('./linguistic-review');
function createConsensusReviewer({primary,secondary}){
 if(typeof primary!=='function'||typeof secondary!=='function'||primary===secondary)throw Error('Two separate reviewers required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(v=>typeof v!=='string'||!v.trim()))throw Error('Invalid lexical record');
 const results=await Promise.all([primary({word:[...word]}),secondary({word:[...word]})]);
 const out={evidenceByCriterion:{}};
 for(const k of criteria){
 const votes=results.map(v=>v?.[k]);
 const evidence=results.map(v=>v?.evidenceByCriterion?.[k]);
 if(votes.some(v=>!['pass','fail','uncertain'].includes(v))||evidence.some(e=>typeof e!=='string'||!e.trim()))throw Error('Incomplete independent verdict');
 out[k]=votes.includes('fail')?'fail':votes.every(v=>v==='pass')?'pass':'uncertain';
 out.evidenceByCriterion[k]=evidence.map((e,i)=>'Reviewer '+(i+1)+' ['+votes[i]+']: '+e).join('\n');
 }
 if(!/[\u05b0-\u05bb\u05c7]/u.test(word[0])||!/[\u05b0-\u05bb\u05c7]/u.test(word[4])){
 out.niqqud='fail';out.evidenceByCriterion.niqqud+='\nDeterministic check: missing vowel marks in lemma or example.';
 }
 return out;
 };
}
module.exports={createConsensusReviewer};
