'use strict';
const {reviewPackage}=require('./review-service');
const {signReview}=require('./reviewer-sign');
const {validatePackage}=require('./validate-package');
async function independentReview(candidate,historical,{readAsset,reviewWord,reviewDaily,producer,reviewer,privateKey}){
 const pkg=structuredClone({lesson:candidate.lesson,assets:candidate.assets,review:{linguistic:true,media:true}});
 const technical=await validatePackage(pkg,historical,readAsset);
 if(!technical.ok)throw Error('Technical validation failed: '+technical.errors.join('; '));
 pkg.semanticReview=await reviewPackage(pkg,{readAsset,reviewWord,reviewDaily,producer,reviewer});
 pkg.attestation=signReview(pkg,{producer,reviewer,privateKey});
 return pkg;
}
module.exports={independentReview};
