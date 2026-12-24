'use strict';
function readRuntimeConfig(env=process.env){
 const required=['HEBREO_PRODUCER_OPENAI_KEY','HEBREO_REVIEWER_OPENAI_KEY','HEBREO_PRIMARY_MODEL','HEBREO_SECONDARY_MODEL','HEBREO_IMAGE_MODEL','HEBREO_SPEECH_MODEL','HEBREO_VISION_MODEL','HEBREO_TRANSCRIPTION_MODEL','HEBREO_ACOUSTIC_MODEL','HEBREO_LOCAL_WHISPER_MODEL','HEBREO_DRAFT_DIRECTORY','HEBREO_REVIEWER_PRIVATE_KEY','HEBREO_PUBLICATION_PRIVATE_KEY'];
 const missing=required.filter(k=>typeof env[k]!=='string'||!env[k].trim());
 const issues=[];
 if(env.HEBREO_PRODUCER_OPENAI_KEY&&env.HEBREO_PRODUCER_OPENAI_KEY===env.HEBREO_REVIEWER_OPENAI_KEY)issues.push('Producer and reviewer credentials must differ');
 if(env.HEBREO_PRIMARY_MODEL&&env.HEBREO_PRIMARY_MODEL===env.HEBREO_SECONDARY_MODEL)issues.push('Linguistic models must differ');
 for(const k of ['HEBREO_LOCAL_WHISPER_MODEL','HEBREO_DRAFT_DIRECTORY'])if(env[k]&&!require('node:path').isAbsolute(env[k]))issues.push(k+' must be absolute');
 return {ready:missing.length===0&&issues.length===0,missing,issues,paidEnabled:false};
}
if(require.main===module){const report=readRuntimeConfig();console.log(JSON.stringify(report,null,2));if(!report.ready)process.exitCode=1}
module.exports={readRuntimeConfig};
