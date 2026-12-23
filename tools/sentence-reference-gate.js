'use strict';
function createSentenceReferenceGate({reference,primary,secondary}){
 if([reference,primary,secondary].some(f=>typeof f!=='function')||new Set([reference,primary,secondary]).size!==3)throw Error('Three distinct providers required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid word');
 const evidence=[];
 for(const [role,provider] of [['reference',reference],['primary',primary],['secondary',secondary]]){
 const v=await provider({word:[...word]});
 if(!['pass','fail','uncertain'].includes(v?.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Invalid '+role+' evidence');
 evidence.push(role+' ['+v.decision+']: '+v.evidence);
 if(v.decision!=='pass')return {decision:v.decision,evidence:evidence.join('\n')};
 }
 return {decision:'pass',evidence:evidence.join('\n')};
 };
}
module.exports={createSentenceReferenceGate};
