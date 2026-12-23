'use strict';
const strip=s=>s.normalize('NFD').replace(/[\u0591-\u05bd\u05bf-\u05c2\u05c4-\u05c5\u05c7]/gu,'').normalize('NFC');
const categories={noun:'Sustantivo',adj:'Adjetivo',verb:'Verbo'};
function createDictionaryIndex(records,{sourceUrl,license}={}){
 if(!Array.isArray(records)||!sourceUrl?.startsWith('https://')||!license?.trim())throw Error('Attributed dictionary dataset required');
 const index=new Map();
 for(const row of records){
 if(row?.lang_code!=='he'||!categories[row.pos]||typeof row.word!=='string')continue;
 // Only explicit pointed headwords; never infer vocalization from unpointed text.
 if(!/[\u05b0-\u05bb\u05c7]/u.test(row.word))continue;
 const key=strip(row.word);
 for(const sense of row.senses||[])for(const gloss of sense.glosses||[]){
 if(typeof gloss!=='string'||!gloss.trim())continue;
 const entry={form:row.word.normalize('NFC'),gloss:gloss.trim(),category:categories[row.pos],source:sourceUrl+' | '+license};
 if(!index.has(key))index.set(key,[]);
 index.get(key).push(entry);
 }
 }
 return async ({unpointed,gloss,category})=>(index.get(strip(unpointed))||[]).filter(e=>e.gloss===gloss&&e.category===category).map(e=>({...e}));
}
module.exports={createDictionaryIndex};
