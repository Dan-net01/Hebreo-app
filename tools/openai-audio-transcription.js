'use strict';
const normalize=s=>s.normalize('NFC').toLocaleLowerCase().replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').replace(/[\p{P}\p{Z}\s]+/gu,' ').trim();
function createOpenAIAudioTranscription({apiKey=process.env.HEBREO_REVIEWER_OPENAI_KEY,model=process.env.HEBREO_TRANSCRIPTION_MODEL,fetchImpl=globalThis.fetch}={}){
 if(!apiKey?.trim()||!model?.trim())throw Error('Transcription credentials and model required');
 return async ({bytes,expected,criterion})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>25*1024*1024)throw Error('Invalid audio');
  if(criterion==='daily')return {decision:'uncertain',evidence:'Multilingual daily alignment requires a separate provider'};
  if(!expected||!['he','es'].includes(expected.language)||typeof expected.text!=='string'||!normalize(expected.text))throw Error('Invalid expected text');
  const form=new FormData();
  form.append('file',new Blob([bytes],{type:'audio/mpeg'}),'original.mp3');
  form.append('model',model);form.append('language',expected.language);form.append('response_format','json');
  const response=await fetchImpl('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+apiKey},body:form,signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error('Transcription HTTP '+response.status);
  const data=await response.json();
  if(typeof data.text!=='string'||!normalize(data.text))throw Error('Missing transcript');
  const matches=normalize(data.text)===normalize(expected.text);
  return {decision:matches?'pass':'uncertain',evidence:JSON.stringify({transcript:data.text,expected:expected.text,language:expected.language,matches,scope:'lexical agreement only; not pronunciation certification'})};
 };
}
module.exports={createOpenAIAudioTranscription};
