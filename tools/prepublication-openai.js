'use strict';
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
const {createReviewedPrepublication}=require('./prepublication-linguistic');
function configureReviewedPrepublication({allowPaid=false,reviewerKey,producerKey,primaryModel,secondaryModel,maxRequests=0,fetchImpl=globalThis.fetch,...options}={}){
 if(allowPaid!==true)throw Error('Explicit paid execution approval required');
 if(!reviewerKey?.trim()||!producerKey?.trim()||reviewerKey===producerKey||!primaryModel?.trim()||!secondaryModel?.trim()||primaryModel===secondaryModel)throw Error('Distinct reviewer credentials and models required');
 if(!Number.isInteger(maxRequests)||maxRequests<40||maxRequests>200)throw Error('Explicit request budget required');
 let used=0;
 const boundedFetch=async(url,init)=>{
  if(url!=='https://api.openai.com/v1/responses'||used>=maxRequests)throw Error('Review request budget exhausted');
  used++;return fetchImpl(url,init);
 };
 const controller=createReviewedPrepublication({...options,
 primary:createOpenAILinguisticReviewer({apiKey:reviewerKey,model:primaryModel,fetchImpl:boundedFetch}),
 secondary:createOpenAILinguisticReviewer({apiKey:reviewerKey,model:secondaryModel,fetchImpl:boundedFetch})});
 return {...controller,usage:()=>({requests:used,limit:maxRequests})};
}
module.exports={configureReviewedPrepublication};
