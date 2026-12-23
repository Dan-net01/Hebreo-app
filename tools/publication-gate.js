'use strict';
const {validatePackage}=require('./validate-package');
const {validateReview}=require('./validate-review');
const {verifyAttestation}=require('./review-attestation');
async function publicationGate(pkg,historical,readAsset,trust){
 try{
 if(!trust?.trustedReviewer||!trust?.producer)return {ok:false,stage:'reviewer',errors:['Trusted reviewer verification unavailable']};
 const technical=await validatePackage(pkg,historical,readAsset);
 if(!technical.ok)return {ok:false,stage:'technical',errors:technical.errors};
 const semantic=validateReview(pkg);
 if(!semantic.ok)return {ok:false,stage:'semantic',errors:semantic.errors};
 if(!verifyAttestation({review:pkg.semanticReview,lesson:pkg.lesson,assets:pkg.assets,attestation:pkg.attestation,trustedReviewer:trust.trustedReviewer,producer:trust.producer}))return {ok:false,stage:'reviewer',errors:['Independent review not authenticated']};
 return {ok:true,stage:'approved',warnings:technical.warnings};
 }catch(e){return {ok:false,stage:'exception',errors:[String(e.message||e)]};}
}
module.exports={publicationGate};
