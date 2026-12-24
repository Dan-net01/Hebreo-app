'use strict';
const {createApprovedSyncRelease}=require('./approved-sync-release');
function createExperimentalReview({produce,reviewProviders}={}){
 if(typeof produce!=='function')throw Error('Production pipeline required');
 const approve=createApprovedSyncRelease(reviewProviders);
 return async ({date,topic,db,producer,reviewer,reviewerPrivateKey,publicationPrivateKey,trust})=>{
  const staged=await produce({date,topic});
  if(staged.candidate?.lesson?.date!==date||typeof staged.readAsset!=='function'||!Array.isArray(staged.historical))throw Error('Invalid staged production');
  const result=await approve({candidate:staged.candidate,historical:staged.historical,readAsset:staged.readAsset,db,producer,reviewer,reviewerPrivateKey,publicationPrivateKey,trust});
  return {envelope:result.envelope,package:result.package,readAsset:staged.readAsset};
 };
}
module.exports={createExperimentalReview};
