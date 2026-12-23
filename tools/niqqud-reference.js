'use strict';
const strip=s=>s.normalize('NFD').replace(/[\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]/gu,'').normalize('NFC');
const norm=s=>s.normalize('NFC').trim();
const vowels=/[\u05b0-\u05bb\u05c7]/u;
function createNiqqudReference({lookup}){
 if(typeof lookup!=='function')throw Error('Verified lexical lookup required');
 return async ({word})=>{
 if(!Array.isArray(word)||word.length!==6||word.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid lexical record');
 const [lemma,gloss,category,,example]=word;
 if(!vowels.test(lemma)||!vowels.test(example))return {decision:'fail',evidence:'Missing vowel marks in lemma or example'};
 const entries=await lookup({unpointed:strip(lemma),gloss,category});
 if(!Array.isArray(entries))throw Error('Invalid reference response');
 const relevant=entries.filter(e=>typeof e?.form==='string'&&strip(e.form)===strip(lemma)&&e.gloss===gloss&&e.category===category&&typeof e.source==='string'&&e.source.trim()&&vowels.test(e.form));
 if(!relevant.length)return {decision:'uncertain',evidence:'No matching verified lexical reference'};
 const match=relevant.find(e=>norm(e.form)===norm(lemma));
 return match?{decision:'pass',evidence:'Lemma matches reference: '+match.source}:{decision:'fail',evidence:'Lemma differs from reference forms: '+relevant.map(e=>e.form+' ('+e.source+')').join('; ')};
 };
}
module.exports={createNiqqudReference};
