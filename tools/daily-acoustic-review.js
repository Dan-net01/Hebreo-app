'use strict';
const criteria=['pronunciation','stress','clarity','pace','distortion'];
function createDailyAcousticReview({inspect,split}={}){
 if(typeof inspect!=='function'||typeof split!=='function'||inspect===split)throw Error('Independent acoustic inspector and splitter required');
 return async ({bytes,expected,criterion})=>{
  if(criterion!=='daily'||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>10*1024*1024||!Array.isArray(expected)||expected.length!==100||expected.some(x=>!['he','es'].includes(x?.language)||typeof x.text!=='string'||!x.text.trim()))throw Error('Invalid daily acoustic input');
  const clips=await split({bytes:Buffer.from(bytes)});
  if(!Array.isArray(clips)||clips.length!==100||clips.some(b=>!Buffer.isBuffer(b)||!b.length||b.length>1024*1024))return {decision:'uncertain',evidence:'Unable to isolate exactly 100 original speech segments'};
  const evidence=[];
  for(let i=0;i<100;i++){
   const v=await inspect({bytes:Buffer.from(clips[i]),reference:structuredClone(expected[i]),criteria:[...criteria],profile:i%5===4?'natural beginner sentence':'clear deliberate isolated word'});
   if(!v||criteria.some(k=>!['pass','fail','uncertain'].includes(v[k]?.decision)||typeof v[k]?.evidence!=='string'||!v[k].evidence.trim()))throw Error('Incomplete daily acoustic evidence');
   evidence.push({index:i,criteria:v});
   if(criteria.some(k=>v[k].decision!=='pass'))return {decision:criteria.some(k=>v[k].decision==='fail')?'fail':'uncertain',evidence:JSON.stringify(evidence)};
  }
  return {decision:'pass',evidence:JSON.stringify(evidence)};
 };
}
module.exports={createDailyAcousticReview};
