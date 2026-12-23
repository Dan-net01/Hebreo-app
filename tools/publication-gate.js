'use strict';
const {validatePackage}=require('./validate-package');
const {validateReview}=require('./validate-review');
async function publicationGate(pkg,historical,readAsset,verifyReviewer){
 try{
 if(typeof verifyReviewer!=='function')return {ok:false,stage:'reviewer',errors:['Trusted reviewer verification unavailable']};
 const technical=await validatePackage(pkg,historical,readAsset);
 if(!technical.ok)return {ok:false,stage:'technical',errors:technical.errors};
 const semantic=validateReview(pkg);
 if(!semantic.ok)return {ok:false,stage:'semantic',errors:semantic.errors};
 if(await verifyReviewer(pkg)!==true)return {ok:false,stage:'reviewer',errors:['Independent review not authenticated']};
 return {ok:true,stage:'approved',warnings:technical.warnings};
 }catch(e){return {ok:false,stage:'exception',errors:[String(e.message||e)]};}
}
module.exports={publicationGate};
