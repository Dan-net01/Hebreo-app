'use strict';
function createAudioConsensus({transcribe,assessAcoustics}){
 if(typeof transcribe!=='function'||typeof assessAcoustics!=='function'||transcribe===assessAcoustics)throw Error('Distinct audio providers required');
 function validate(v){if(!v||!['pass','fail','uncertain'].includes(v.decision)||typeof v.evidence!=='string'||!v.evidence.trim())throw Error('Invalid audio evidence');return v}
 return async ({bytes,expected,criterion})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>25*1024*1024)throw Error('Invalid audio bytes');
  const input=()=>({bytes:Buffer.from(bytes),expected:structuredClone(expected),criterion});
  const content=validate(await transcribe(input()));
  if(content.decision!=='pass')return {decision:content.decision,evidence:JSON.stringify({content})};
  const acoustic=validate(await assessAcoustics(input()));
  return {decision:acoustic.decision,evidence:JSON.stringify({content,acoustic})};
 };
}
module.exports={createAudioConsensus};
