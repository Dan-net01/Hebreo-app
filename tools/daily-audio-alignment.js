'use strict';
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').replace(/[\p{P}\s]+/gu,' ').trim();
function createDailyAudioAlignment({align,pauseSeconds=2,toleranceSeconds=.35}){
 if(typeof align!=='function'||!Number.isFinite(pauseSeconds)||pauseSeconds<=0||!Number.isFinite(toleranceSeconds)||toleranceSeconds<0||toleranceSeconds>=pauseSeconds)throw Error('Invalid alignment configuration');
 return async ({bytes,expected,criterion})=>{
  if(criterion!=='daily'||!Buffer.isBuffer(bytes)||!bytes.length||!Array.isArray(expected)||expected.length!==100||expected.some(x=>!['he','es'].includes(x?.language)||typeof x.text!=='string'||!normalize(x.text)))throw Error('Invalid daily audio');
  const result=await align({bytes:Buffer.from(bytes)});
  if(!result||!Number.isFinite(result.duration)||result.duration<=0||!Array.isArray(result.segments)||typeof result.complete!=='boolean')throw Error('Invalid alignment evidence');
  const segments=result.segments;
  const issues=[];
  if(!result.complete||segments.length!==100)issues.push('Incomplete or unexpected speech count');
  let end=0;
  for(let i=0;i<segments.length;i++){
   const s=segments[i],e=expected[i];
   if(!s||typeof s.text!=='string'||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<end||s.end<=s.start||s.end>result.duration)throw Error('Invalid segment timing');
   if(!e||s.language!==e.language||normalize(s.text)!==normalize(e.text))issues.push('Speech mismatch at '+i);
   if(i>0&&Math.abs(s.start-end-pauseSeconds)>toleranceSeconds)issues.push('Pause mismatch at '+i);
   end=s.end;
  }
  return {decision:issues.length?'uncertain':'pass',evidence:JSON.stringify({duration:result.duration,count:segments.length,issues,segments,scope:'sequence and timing only'})};
 };
}
module.exports={createDailyAudioAlignment};
