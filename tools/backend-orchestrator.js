'use strict';
const {createDraftStore}=require('./prepublication-store');
const {createReviewedPrepublication}=require('./prepublication-linguistic');
const {createLockedSelectionPublisher}=require('./prepublication-publisher');
const {createRemoteReceiptVerifier}=require('./prepublication-receipt');
const {createGitHubAtomicCommit}=require('./github-atomic-commit');
const {assembleDailyAudio}=require('./daily-audio-assembler');
function createBackend({directory,loadHistory,primary,secondary,media,reviewProviders,loadPublicationContext,github,clock=Date.now,store=createDraftStore(directory),assembleDaily=assembleDailyAudio,findVerifiedReceipt=createRemoteReceiptVerifier(github),commitAtomically=createGitHubAtomicCommit(github)}){
 const publish=createLockedSelectionPublisher({loadHistory,media,reviewProviders,loadPublicationContext,assembleDaily,findVerifiedReceipt,commitAtomically});
 const controller=createReviewedPrepublication({store,loadHistory,primary,secondary,clock,publish,verifyReceipt:async({receipt,lesson,expectedDigest})=>{
  const remote=await findVerifiedReceipt({lesson,expectedDigest,commitSha:receipt.commitSha});
  return remote?.lessonDigest===expectedDigest&&remote?.commitSha===receipt.commitSha;
 }});
 return {
  propose:controller.propose,replace:controller.replace,status:date=>store.read(date),
  async approve(date,expected){await controller.close(date,expected,true);return controller.publish(date)},
  async tick(date){
   let state=await store.read(date);
   if(!state)return {status:'missing'};
   if(state.status==='draft'){
    if(clock()<state.closesAt)return state;
    state=await controller.close(date,state.digest,false);
   }
   if(state.status==='locked')return controller.publish(date);
   if(state.status==='published')return state;
   throw Error('Unknown lifecycle state');
  }
 };
}
module.exports={createBackend};
