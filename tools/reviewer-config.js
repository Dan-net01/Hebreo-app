'use strict';
function loadReviewerConfig(env=process.env){
 const required=name=>{const v=env[name];if(typeof v!=='string'||!v.trim())throw Error('Missing configuration: '+name);return v.trim();};
 const apiKey=required('HEBREO_REVIEWER_OPENAI_KEY');
 if(env.HEBREO_PRODUCER_OPENAI_KEY?.trim()===apiKey)throw Error('Producer and reviewer credentials must differ');
 const linguisticModel=required('HEBREO_REVIEWER_MODEL');
 const visionModel=required('HEBREO_REVIEWER_VISION_MODEL');
 return Object.freeze({linguisticModel,visionModel,createLinguisticOptions:()=>({apiKey,model:linguisticModel}),createVisualOptions:()=>({apiKey,model:visionModel})});
}
module.exports={loadReviewerConfig};
