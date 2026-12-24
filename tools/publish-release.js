'use strict';
const {createHash}=require('node:crypto');
const {createApprovedSyncRelease}=require('./approved-sync-release');
function createPublisher({providers,commitAtomically}){
 if(typeof commitAtomically!=='function')throw Error('Atomic publication provider required');
 const approve=createApprovedSyncRelease(providers);
 return async input=>{
  if(!/^[a-f0-9]{40}$/.test(input.expectedHead))throw Error('Expected Git head required');
  const {envelope,package:pkg}=await approve(input);
  const files=[];
  for(const asset of pkg.assets){
   const bytes=Buffer.from(await input.readAsset(asset.path));
   if(bytes.length!==asset.bytes||createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('Asset changed before publication');
   files.push({path:asset.path,bytes,createOnly:true});
  }
  const date=pkg.lesson.date;
  files.push({path:'releases/'+date+'.json',bytes:Buffer.from(JSON.stringify(envelope)),createOnly:true});
  const result=await commitAtomically({expectedHead:input.expectedHead,files,message:'Publish validated Hebrew Alef lesson '+date});
  if(!result||!/^[a-f0-9]{40}$/.test(result.commitSha))throw Error('Publication not confirmed; reconcile remote head before retry');
  return {date,commitSha:result.commitSha};
 };
}
module.exports={createPublisher};
