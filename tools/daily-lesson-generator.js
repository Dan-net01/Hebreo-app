'use strict';
const {validateLesson,normalize}=require('./validate-lesson');
const quotas={Sustantivo:10,Adjetivo:5,Verbo:5};
function createDailyLessonGenerator({propose,maxAttempts=4}={}){
 if(typeof propose!=='function'||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>8)throw Error('Invalid generator configuration');
 return async ({date,topic,historical})=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||typeof topic!=='string'||!topic.trim()||!Array.isArray(historical))throw Error('Invalid lesson request');
  if(historical.some(l=>l.date===date))throw Error('Date already exists');
  const known=new Set(historical.flatMap(l=>l.words.map(w=>normalize(w[0]))));
  const accepted=[],counts={Sustantivo:0,Adjetivo:0,Verbo:0};
  for(let attempt=0;attempt<maxAttempts&&accepted.length<20;attempt++){
   const remaining=Object.fromEntries(Object.keys(quotas).map(k=>[k,quotas[k]-counts[k]]));
   const words=await propose({date,topic,remaining,excluded:[...known]});
   if(!Array.isArray(words)||words.length>60)throw Error('Invalid proposal');
   for(const w of words){
    if(!Array.isArray(w)||w.length!==6||w.some(s=>typeof s!=='string'||!s.trim())||!Object.hasOwn(quotas,w[2]))continue;
    const k=normalize(w[0]);
    if(!/[א-ת]/.test(k)||!/[\u05b0-\u05bb\u05c7]/.test(w[0])||known.has(k)||counts[w[2]]>=quotas[w[2]])continue;
    known.add(k);accepted.push(w.slice());counts[w[2]]++;
   }
  }
  const lesson={date,title:topic.trim(),words:Object.keys(quotas).flatMap(k=>accepted.filter(w=>w[2]===k))};
  const verdict=validateLesson(lesson,historical);
  if(!verdict.ok)throw Error('Lesson generation blocked: '+verdict.errors.join('; '));
  return {lesson,warnings:verdict.warnings};
 };
}
module.exports={createDailyLessonGenerator};
