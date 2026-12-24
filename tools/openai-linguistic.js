'use strict';
const {createLinguisticReviewer}=require('./linguistic-review');
function createOpenAILinguisticReviewer({apiKey=process.env.HEBREO_REVIEWER_OPENAI_KEY,model=process.env.HEBREO_REVIEWER_MODEL,fetchImpl=globalThis.fetch}={}){
 if(!apiKey?.trim()||!model?.trim())throw Error('Reviewer API key and model required');
 return createLinguisticReviewer({evaluate:async({rubric,word,criteria})=>{
 const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 const schema=object({evidenceByCriterion:object(Object.fromEntries(criteria.map(k=>[k,{type:'string'}]))),...Object.fromEntries(criteria.map(k=>[k,{type:'string',enum:['pass','fail','uncertain']} ]))});
 const response=await fetchImpl('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},signal:AbortSignal.timeout(90000),body:JSON.stringify({model,store:false,max_output_tokens:1600,input:[{role:'system',content:rubric},{role:'user',content:JSON.stringify({hebrewLemma:word[0],spanishGloss:word[1],lexicalCategory:word[2],grammaticalNotes:word[3],hebrewExample:word[4],spanishExample:word[5]})}],text:{format:{type:'json_schema',name:'linguistic_review',strict:true,schema}}})});
 if(!response.ok)throw Error('Reviewer API HTTP '+response.status);
 const data=await response.json();
 if(data.status!=='completed')throw Error('Incomplete reviewer response');
 const parts=(data.output||[]).filter(x=>x.type==='message').flatMap(x=>x.content||[]);
 if(parts.some(x=>x.type==='refusal'))throw Error('Reviewer refused');
 const outputs=parts.filter(x=>x.type==='output_text');
 if(outputs.length!==1)throw Error('Expected one structured verdict');
 return JSON.parse(outputs[0].text);
 }});
}
module.exports={createOpenAILinguisticReviewer};
