'use strict';
const {createOpenAIVisualReviewer}=require('./openai-visual');
const {createOpenAIAudioTranscription}=require('./openai-audio-transcription');
const {createOpenAIAcousticInspector}=require('./openai-acoustic-inspector');
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
const {createApprovedReviewCache}=require('./approved-review-cache');
function configureExperimentalReviewProviders({allowPaid=false,reviewerKey,producerKey,linguisticModel,visionModel,transcriptionModel,acousticModel,alignDaily,inspectDailyAcoustics,localTranscribe,cache,fetchImpl=globalThis.fetch,maxRequests=0}={}){
 if(allowPaid!==true)throw Error('Explicit paid execution approval required');
 if(!reviewerKey?.trim()||!producerKey?.trim()||reviewerKey===producerKey)throw Error('Separate credentials required');
 if(!Number.isSafeInteger(maxRequests)||maxRequests<1||maxRequests>200)throw Error('Explicit request limit required');
 if(typeof alignDaily!=='function'||typeof inspectDailyAcoustics!=='function'||alignDaily===inspectDailyAcoustics)throw Error('Distinct daily providers required');
 if(localTranscribe!==undefined&&typeof localTranscribe!=='function')throw Error('Invalid local transcription provider');
 let used=0;
 const boundedFetch=async (...args)=>{
  if(used>=maxRequests)throw Error('Review request limit reached');
  used++;
  return fetchImpl(...args);
 };
 const common={apiKey:reviewerKey,fetchImpl:boundedFetch};
 const linguistic=createOpenAILinguisticReviewer({...common,model:linguisticModel}),visual=createOpenAIVisualReviewer({...common,model:visionModel});
 const wrap=(evaluate,scope,model,criteria)=>cache?createApprovedReviewCache({...cache,version:JSON.stringify([cache.version,model]),scope,criteria})(evaluate):evaluate;
 if(cache&&(!cache.version||typeof cache.version!=='string'))throw Error('Explicit cache policy version required');
 const acoustic=createOpenAIAcousticInspector({...common,model:acousticModel});
 const inspectAcoustics=async input=>{
  if(!cache)return acoustic(input);
  const {bytes,reference,criteria,profile}=input;
  const run=wrap(async ({assets})=>{
   const v=await acoustic({...input,bytes:assets[0].bytes});
   return {...Object.fromEntries(criteria.map(k=>[k,v[k].decision])),evidenceByCriterion:Object.fromEntries(criteria.map(k=>[k,v[k].evidence]))};
  },'acoustic',acousticModel,criteria);
  const verdict=await run({word:[JSON.stringify(reference),profile],assets:[{role:'audio',bytes}]});
  return Object.fromEntries(criteria.map(k=>[k,{decision:verdict[k],evidence:verdict.evidenceByCriterion[k]}]));
 };
 return {linguistic:wrap(linguistic,'linguistic',linguisticModel,['translation','niqqud','grammar','example','level']),visual:wrap(visual,'visual',visionModel,['image']),transcribe:localTranscribe||createOpenAIAudioTranscription({...common,model:transcriptionModel}),inspectAcoustics,alignDaily,inspectDailyAcoustics};
}
module.exports={configureExperimentalReviewProviders};
