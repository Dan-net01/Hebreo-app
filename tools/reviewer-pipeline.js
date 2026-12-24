'use strict';
const {createAudioReviewer}=require('./audio-review');
const {createAudioConsensus}=require('./audio-consensus');
const {createAcousticGate}=require('./audio-acoustic-gate');
const {createDailyAudioAlignment}=require('./daily-audio-alignment');
const {createCombinedReviewer}=require('./combined-review');
const {independentReview}=require('./independent-review');
function createReviewerPipeline({linguistic,visual,transcribe,inspectAcoustics,alignDaily,inspectDailyAcoustics}){
 if(typeof inspectDailyAcoustics!=='function'||inspectDailyAcoustics===alignDaily)throw Error('Independent daily acoustic provider required');
 const individual=createAudioConsensus({transcribe,assessAcoustics:createAcousticGate({inspect:inspectAcoustics})});
 const alignment=createDailyAudioAlignment({align:alignDaily});
 const daily=createAudioConsensus({transcribe:alignment,assessAcoustics:inspectDailyAcoustics});
 const audio=createAudioReviewer({evaluate:input=>input.criterion==='daily'?daily(input):individual(input)});
 const reviewer=createCombinedReviewer({linguistic,visual,audio});
 return async (candidate,historical,{readAsset,producer,reviewer:reviewerId,privateKey})=>independentReview(candidate,historical,{readAsset,producer,reviewer:reviewerId,privateKey,reviewWord:reviewer.reviewWord,reviewDaily:reviewer.reviewDaily});
}
module.exports={createReviewerPipeline};
