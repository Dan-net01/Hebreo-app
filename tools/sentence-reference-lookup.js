'use strict';
const {inventory}=require('./hebrew-mark-inventory');
const strip=s=>s.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
function createSentenceReferenceLookup({lookup}){
 if(typeof lookup!=='function')throw Error('Contextual reference lookup required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid lexical record');
 const sentence=word[4].normalize('NFC');
 const tokens=sentence.match(/[\u05d0-\u05ea][\u05d0-\u05ea\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]*/gu)||[];
 if(!tokens.length)return {decision:'fail',evidence:'No Hebrew tokens'};
 const evidence=[];let uncertain=false;
 for(let index=0;index<tokens.length;index++){
 const token=tokens[index];inventory(token);
 const result=await lookup({sentence,index,unpointed:strip(token),translation:word[5]});
 if(!result||!Array.isArray(result.forms)||typeof result.complete!=='boolean')throw Error('Invalid reference response');
 const forms=result.forms;
 for(const f of forms)if(typeof f?.form!=='string'||strip(f.form)!==strip(token)||typeof f.sourceUrl!=='string'||!f.sourceUrl.startsWith('https://')||typeof f.license!=='string'||!f.license.trim()||typeof f.contextEvidence!=='string'||!f.contextEvidence.trim())throw Error('Invalid contextual reference');
 const exact=forms.some(f=>f.form.normalize('NFC')===token);
 evidence.push({index,token,exact,complete:result.complete,forms});
 if(!exact&&result.complete&&forms.length)return {decision:'fail',evidence:JSON.stringify(evidence)};
 if(!exact||!result.complete)uncertain=true;
 }
 return {decision:uncertain?'uncertain':'pass',evidence:JSON.stringify(evidence)};
 };
}
module.exports={createSentenceReferenceLookup};
