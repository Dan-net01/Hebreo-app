'use strict';
const strip=s=>s.normalize('NFD').replace(/[\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]/gu,'').normalize('NFC');
const clean=s=>s.normalize('NFC').trim().toLocaleLowerCase('es').replace(/[.!?]+$/u,'').trim();
const pos={Sustantivo:'noun',Adjetivo:'adj',Verbo:'verb'};
function createMeaningLookup(rows,{sourceUrl,license}={}){
 if(!Array.isArray(rows)||!sourceUrl?.startsWith('https://')||!license?.trim())throw Error('Attributed source required');
 return ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid word');
 const [lemma,gloss,category]=word;
 const matches=[];
 for(const row of rows){
 if(row?.lang_code!=='he'||row.pos!==pos[category]||typeof row.word!=='string'||strip(row.word)!==strip(lemma))continue;
 for(const sense of row.senses||[])for(const definition of sense.glosses||[]){
 if(typeof definition==='string'&&clean(definition)===clean(gloss))matches.push({definition,headword:row.word,senseId:sense.id||null,sourceUrl,license});
 }
 }
 return {decision:matches.length?'pass':'uncertain',matches,scope:'meaning-only; no vocalization or context certification'};
 };
}
module.exports={createMeaningLookup};
