'use strict';
function createLexicalReviewGate({linguistic,meaning,niqqud}){
 if([linguistic,meaning,niqqud].some(f=>typeof f!=='function'))throw Error('All independent checks required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid word');
 const m=await meaning({word:[...word]});
 const n=await niqqud({word:[...word]});
 for(const v of [m,n])if(!['pass','fail','uncertain'].includes(v?.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Missing lexical evidence');
 const result=await linguistic({word:[...word]});
 const out={...result,evidenceByCriterion:{...result?.evidenceByCriterion}};
 for(const [k,v] of [['translation',m],['niqqud',n]]){
 if(!['pass','fail','uncertain'].includes(out[k])||typeof out.evidenceByCriterion[k]!=='string'||!out.evidenceByCriterion[k].trim())throw Error('Missing linguistic evidence');
 out[k]=out[k]==='fail'||v.decision==='fail'?'fail':out[k]==='pass'&&v.decision==='pass'?'pass':'uncertain';
 out.evidenceByCriterion[k]+='\nIndependent lexical check ['+v.decision+']: '+v.evidence;
 }
 return out;
 };
}
module.exports={createLexicalReviewGate};
