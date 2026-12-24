'use strict';
const {loadHistoricalCatalog}=require('./historical-catalog');
const {createDailyLessonGenerator}=require('./daily-lesson-generator');
const {createOpenAIVocabularyProvider}=require('./openai-vocabulary-provider');
function createDailyCandidatePipeline({root,propose,reviewWord,maxAttempts=4}={}){
 if(typeof root!=='string'||!root||typeof reviewWord!=='function')throw Error('Catalog root and independent linguistic review required');
 return async ({date,topic})=>{
  const historical=await loadHistoricalCatalog(root);
  if(historical.some(l=>l.date===date))throw Error('Date already exists');
  const provider=propose||createOpenAIVocabularyProvider();
  const generate=createDailyLessonGenerator({propose:provider,maxAttempts});
  const {lesson,warnings}=await generate({date,topic,historical});
  for(const word of lesson.words){
   const result=await reviewWord(word.slice());
   if(result?.ok!==true)throw Error('Independent linguistic review blocked: '+word[0]);
  }
  return {lesson,warnings,historical};
 };
}
module.exports={createDailyCandidatePipeline};
