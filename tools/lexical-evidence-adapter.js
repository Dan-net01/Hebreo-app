'use strict';
const {createMeaningLookup}=require('./dictionary-meaning');
const {collectCandidates}=require('./dictionary-candidates');
function createLexicalMeaningAdapter(rows,source){
 const lookup=createMeaningLookup(rows,source);
 return ({word})=>{
 const result=lookup({word});
 const candidates=collectCandidates(rows,word);
 return {decision:result.decision,evidence:JSON.stringify({scope:result.scope,matches:result.matches,candidates,source:{sourceUrl:source.sourceUrl,license:source.license}})};
 };
}
module.exports={createLexicalMeaningAdapter};
