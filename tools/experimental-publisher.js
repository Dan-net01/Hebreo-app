'use strict';
const {createExperimentalReview}=require('./experimental-review');
function createExperimentalPublisher({produce,reviewProviders,commitAtomically}={}){
 if(typeof commitAtomically!=='function')throw Error('Atomic publication provider required');
 const review=createExperimentalReview({produce,reviewProviders});
 return async input=>{
  if(!/^[a-f0-9]{40}$/.test(input?.expectedHead||''))throw Error('Expected Git head required');
  const {package:pkg,envelope,readAsset}=await review(input);
  const files=[];
  for(const a of pkg.assets){
   const original=Buffer.from(await readAsset(a.path));
   const {createHash}=require('node:crypto');
   if(original.length!==a.bytes||createHash('sha256').update(original).digest('hex')!==a.sha256)throw Error('Asset changed after review');
   files.push({path:a.path,bytes:original,createOnly:true});
  }
  files.push({path:'releases/'+pkg.lesson.date+'.json',bytes:Buffer.from(JSON.stringify(envelope)),createOnly:true});
  const published=await commitAtomically({expectedHead:input.expectedHead,files,message:'Publish reviewed Hebrew Alef lesson '+pkg.lesson.date});
  if(!/^[a-f0-9]{40}$/.test(published?.commitSha||''))throw Error('Publication not confirmed; reconcile remote state');
  return {date:pkg.lesson.date,commitSha:published.commitSha};
 };
}
module.exports={createExperimentalPublisher};
