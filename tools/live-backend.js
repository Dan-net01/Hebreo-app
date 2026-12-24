'use strict';
const {createBackend}=require('./backend-orchestrator');
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
const {createOpenAIMediaProviders}=require('./openai-media-provider');
const {configureExperimentalReviewProviders}=require('./experimental-review-providers');
const {createOpenAIAcousticInspector}=require('./openai-acoustic-inspector');
const {createDailyAcousticReview}=require('./daily-acoustic-review');
const {createLocalDailyAlignment}=require('./local-daily-alignment');
function configureLiveBackend({allowPaid=false,producerKey,reviewerKey,models={},requestLimit=0,fetchImpl=globalThis.fetch,alignment,splitDaily,localTranscribe,...backend}={}){
 if(allowPaid!==true)throw Error('Explicit paid execution approval required');
 if(!producerKey?.trim()||!reviewerKey?.trim()||producerKey===reviewerKey)throw Error('Separate credentials required');
 if(!Number.isSafeInteger(requestLimit)||requestLimit<1||requestLimit>500)throw Error('Explicit shared request limit required');
 for(const k of ['primary','secondary','image','speech','vision','transcription','acoustic'])if(typeof models[k]!=='string'||!models[k].trim())throw Error('Missing model: '+k);
 if(models.primary===models.secondary)throw Error('Distinct linguistic models required');
 if(typeof splitDaily!=='function')throw Error('Daily audio splitter required');
 let used=0;
 const allowed=new Set(['responses','images/generations','audio/speech','audio/transcriptions','chat/completions'].map(p=>'https://api.openai.com/v1/'+p));
 const bounded=async(url,init)=>{
  if(!allowed.has(url)||used>=requestLimit)throw Error('Shared API request limit reached or endpoint denied');
  used++;return fetchImpl(url,{...init,redirect:'error'});
 };
 const common={apiKey:reviewerKey,fetchImpl:bounded};
 const alignDaily=createLocalDailyAlignment(alignment);
 const inspectDailyAcoustics=createDailyAcousticReview({inspect:createOpenAIAcousticInspector({...common,model:models.acoustic}),split:splitDaily});
 const reviewProviders=configureExperimentalReviewProviders({allowPaid:true,reviewerKey,producerKey,linguisticModel:models.secondary,visionModel:models.vision,transcriptionModel:models.transcription,acousticModel:models.acoustic,alignDaily,inspectDailyAcoustics,localTranscribe,fetchImpl:bounded,maxRequests:200});
 const runtime=createBackend({...backend,primary:createOpenAILinguisticReviewer({...common,model:models.primary}),secondary:createOpenAILinguisticReviewer({...common,model:models.secondary}),media:createOpenAIMediaProviders({apiKey:producerKey,imageModel:models.image,speechModel:models.speech,fetchImpl:bounded}),reviewProviders});
 return {...runtime,usage:()=>({requests:used,limit:requestLimit})};
}
module.exports={configureLiveBackend};
