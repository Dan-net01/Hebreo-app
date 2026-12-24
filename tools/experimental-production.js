'use strict';
const {createDailyCandidatePipeline}=require('./daily-candidate-pipeline');
const {createConsensusReviewer}=require('./linguistic-consensus');
const {createDailyMediaGenerator}=require('./daily-media-generator');
const {createOpenAIMediaProviders}=require('./openai-media-provider');
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
const {assembleDailyAudio}=require('./daily-audio-assembler');
function createExperimentalProduction({root,propose,primary,secondary,media,assembleDaily=assembleDailyAudio}={}){
 const reviewWord=createConsensusReviewer({primary,secondary});
 const generateCandidate=createDailyCandidatePipeline({root,propose,reviewWord});
 if(!media||typeof media.image!=='function'||typeof media.speech!=='function')throw Error('Media providers required');
 return createDailyMediaGenerator({generateCandidate,image:media.image,speech:media.speech,assembleDaily});
}
function configureOpenAIProduction({root,allowPaid=false,producerKey,reviewerKey,primaryModel,secondaryModel,imageModel,speechModel,propose}={}){
 if(allowPaid!==true)throw Error('Explicit paid execution approval required');
 if(!producerKey||!reviewerKey||producerKey===reviewerKey||!primaryModel||!secondaryModel||primaryModel===secondaryModel||typeof propose!=='function')throw Error('Separate credentials, distinct review models and explicit vocabulary provider required');
 return createExperimentalProduction({root,propose,primary:createOpenAILinguisticReviewer({apiKey:reviewerKey,model:primaryModel}),secondary:createOpenAILinguisticReviewer({apiKey:reviewerKey,model:secondaryModel}),media:createOpenAIMediaProviders({apiKey:producerKey,imageModel,speechModel})});
}
module.exports={createExperimentalProduction,configureOpenAIProduction};
