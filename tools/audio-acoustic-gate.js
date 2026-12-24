'use strict';
const criteria=['pronunciation','stress','clarity','pace','distortion'];
function createAcousticGate({inspect}){
 if(typeof inspect!=='function')throw Error('Acoustic inspection provider required');
 return async ({bytes,expected,criterion})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>25*1024*1024)throw Error('Invalid original audio');
  if(criterion==='daily')return {decision:'uncertain',evidence:'Daily bilingual timing requires dedicated inspection'};
  if(!expected||!['he','es'].includes(expected.language)||typeof expected.text!=='string'||!expected.text.trim())throw Error('Invalid reference');
  const v=await inspect({bytes:Buffer.from(bytes),reference:structuredClone(expected),criteria:[...criteria],profile:criterion==='exampleAudio'?'natural beginner sentence':'clear deliberate isolated word'});
  if(!v||Object.keys(v).length!==criteria.length)throw Error('Incomplete acoustic assessment');
  for(const key of criteria){const item=v[key];if(!item||!['pass','fail','uncertain'].includes(item.decision)||typeof item.evidence!=='string'||!item.evidence.trim())throw Error('Missing acoustic evidence: '+key)}
  const decisions=criteria.map(k=>v[k].decision);
  return {decision:decisions.includes('fail')?'fail':decisions.every(x=>x==='pass')?'pass':'uncertain',evidence:JSON.stringify(v)};
 };
}
module.exports={createAcousticGate};
