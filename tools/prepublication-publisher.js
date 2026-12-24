'use strict';
const {createHash}=require('node:crypto');
const {createDailyMediaGenerator}=require('./daily-media-generator');
const {createExperimentalPublisher}=require('./experimental-publisher');
const {validateLesson}=require('./validate-lesson');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function createLockedSelectionPublisher({loadHistory,media,assembleDaily,reviewProviders,commitAtomically,loadPublicationContext,findVerifiedReceipt}){
 if([loadHistory,loadPublicationContext,findVerifiedReceipt].some(f=>typeof f!=='function'))throw Error('Publication dependencies required');
 return async ({lesson,expectedDigest,idempotencyKey})=>{
  const selected=structuredClone(lesson);
  if(digest(selected)!==expectedDigest||idempotencyKey!==selected.date+':'+expectedDigest)throw Error('Selection digest mismatch');
  const existing=await findVerifiedReceipt({lesson:selected,expectedDigest});
  if(existing)return existing;
  const historical=await loadHistory();
  const validation=validateLesson(selected,historical);
  if(!validation.ok)throw Error(validation.errors.join('; '));
  const produce=createDailyMediaGenerator({generateCandidate:async()=>({lesson:structuredClone(selected),historical:structuredClone(historical)}),image:media.image,speech:media.speech,assembleDaily});
  const publisher=createExperimentalPublisher({produce,reviewProviders,commitAtomically});
  const context=await loadPublicationContext(selected.date);
  const result=await publisher({...context,date:selected.date,topic:selected.title});
  const receipt=await findVerifiedReceipt({lesson:selected,expectedDigest,commitSha:result.commitSha});
  if(!receipt||receipt.lessonDigest!==expectedDigest||receipt.commitSha!==result.commitSha)throw Error('Published selection could not be verified');
  return receipt;
 };
}
module.exports={createLockedSelectionPublisher};
