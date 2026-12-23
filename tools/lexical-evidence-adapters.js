'use strict';
function adaptMeaning(lookup){
 if(typeof lookup!=='function')throw Error('Meaning lookup required');
 return async ({word})=>{
 const v=await lookup({word:[...word]});
 if(!['pass','uncertain'].includes(v?.decision)||!Array.isArray(v.matches))throw Error('Invalid meaning result');
 const valid=v.matches.filter(m=>typeof m.definition==='string'&&m.definition.trim()&&typeof m.sourceUrl==='string'&&m.sourceUrl.startsWith('https://')&&typeof m.license==='string'&&m.license.trim());
 if(v.decision==='pass'&&(!valid.length||valid.length!==v.matches.length))throw Error('Unattributed meaning evidence');
 return {decision:v.decision,evidence:valid.length?JSON.stringify(valid):'No exact attributed definition found'};
 };
}
function combineVocalization({lemma,example}){
 if(typeof lemma!=='function'||typeof example!=='function')throw Error('Both vocalization reviewers required');
 return async ({word})=>{
 const a=await lemma({word:[...word]}),b=await example({word:[...word]});
 for(const v of [a,b])if(!['pass','fail','uncertain'].includes(v?.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Invalid vocalization evidence');
 return {decision:a.decision==='fail'||b.decision==='fail'?'fail':a.decision==='pass'&&b.decision==='pass'?'pass':'uncertain',evidence:'Lemma: '+a.evidence+'; Example: '+b.evidence};
 };
}
module.exports={adaptMeaning,combineVocalization};
