'use strict';
const {createConsensusReviewer}=require('./linguistic-consensus');
const {criteria}=require('./linguistic-review');
const {validateLesson}=require('./validate-lesson');
const {createPrepublicationController}=require('./prepublication-controller');
function createSelectionReviewer({primary,secondary,loadHistory}){
 if(typeof loadHistory!=='function')throw Error('Historical catalog required');
 const review=createConsensusReviewer({primary,secondary});
 return async lesson=>{
  const copy=structuredClone(lesson),v=validateLesson(copy,await loadHistory());
  if(!v.ok)return {decision:'fail',wordCount:0,errors:v.errors};
  const findings=[];
  for(const word of copy.words){
   const verdict=await review({word});
   findings.push({word:word[0],verdict});
  }
  return {decision:findings.some(f=>criteria.some(k=>f.verdict[k]==='fail'))?'fail':findings.every(f=>criteria.every(k=>f.verdict[k]==='pass'))?'pass':'uncertain',wordCount:findings.length,findings};
 };
}
function createReviewedPrepublication({primary,secondary,loadHistory,...options}){
 return createPrepublicationController({...options,loadHistory,reviewSelection:createSelectionReviewer({primary,secondary,loadHistory})});
}
module.exports={createSelectionReviewer,createReviewedPrepublication};
