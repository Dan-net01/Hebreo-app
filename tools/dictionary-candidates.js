'use strict';
const strip=s=>s.normalize('NFD').replace(/[\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]/gu,'').normalize('NFC');
const pos={Sustantivo:'noun',Adjetivo:'adj',Verbo:'verb'};
function collectCandidates(rows,word){
 if(!Array.isArray(rows)||!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid input');
 const [lemma,,category]=word;
 const out=[];
 for(const row of rows){
 if(row?.lang_code!=='he'||row.pos!==pos[category]||typeof row.word!=='string')continue;
 const direct=strip(row.word)===strip(lemma);
 const forms=(Array.isArray(row.forms)?row.forms:[]).filter(f=>typeof f?.form==='string'&&strip(f.form)===strip(lemma));
 if(!direct&&!forms.length)continue;
 for(const sense of row.senses||[])out.push({headword:row.word,forms,definition:sense.glosses||[],senseId:sense.id||null,match:direct?'headword':'explicit-form',decision:'uncertain'});
 }
 return out;
}
module.exports={collectCandidates};
