'use strict';
const {createOpenAIVisualReviewer}=require('./openai-visual');
const {createOpenAIAudioTranscription}=require('./openai-audio-transcription');
const {createOpenAIAcousticInspector}=require('./openai-acoustic-inspector');
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
function configureExperimentalReviewProviders({allowPaid=false,reviewerKey,producerKey,linguisticModel,visionModel,transcriptionModel,acousticModel,alignDaily,inspectDailyAcoustics,localTranscribe,fetchImpl=globalThis.fetch,maxRequests=0}={}){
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
 return {linguistic:createOpenAILinguisticReviewer({...common,model:linguisticModel}),visual:createOpenAIVisualReviewer({...common,model:visionModel}),transcribe:localTranscribe||createOpenAIAudioTranscription({...common,model:transcriptionModel}),inspectAcoustics:createOpenAIAcousticInspector({...common,model:acousticModel}),alignDaily,inspectDailyAcoustics};
}
module.exports={configureExperimentalReviewProviders};
