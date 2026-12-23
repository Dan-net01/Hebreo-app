'use strict';
const {createOpenAILinguisticReviewer}=require('./openai-linguistic');
const {criteria}=require('./linguistic-review');
const base=[
 ['סֵפֶר','libro','Sustantivo','sefer','יֵשׁ לִי סֵפֶר.','Tengo un libro.'],
 ['גָּדוֹל','grande','Adjetivo','gadol','הַבַּיִת גָּדוֹל.','La casa es grande.'],
 ['לִכְתֹּב','escribir','Verbo','lijtov','אֲנִי רוֹצֶה לִכְתֹּב.','Quiero escribir.'],
 ['שֻׁלְחָן','mesa','Sustantivo','shuljan','זֶה שֻׁלְחָן.','Esto es una mesa.']
];
const cases=base.map((word,i)=>({id:'valid-'+i,word,expected:'pass'}));
function bad(id,i,field,value,criterion){const word=[...base[i]];word[field]=value;cases.push({id,word,expected:'reject',criterion});}
bad('wrong-gloss',0,1,'mesa','translation');
bad('opposite-adjective',1,1,'pequeño','translation');
bad('wrong-verb',2,1,'leer','translation');
bad('missing-niqqud',0,0,'ספר','niqqud');
bad('wrong-niqqud',0,0,'סָפֶר','niqqud');
bad('wrong-category',0,2,'Verbo','grammar');
bad('gender-agreement',1,4,'הַבַּיִת גְּדוֹלָה.','grammar');
bad('wrong-example-translation',2,5,'Quiero comer.','example');
bad('wrong-example-sense',0,4,'יֵשׁ לִי כֶּלֶב.','example');
bad('advanced-example',0,4,'הַסֵּפֶר מְגַלֵּם אֶת הַדִּיכוֹטוֹמְיָה הָאֶפִּיסְטֵמוֹלוֹגִית.','level');
async function benchmark(review){
 const results=[];
 for(const c of cases){
 try{const v=await review({word:[...c.word]});const approved=criteria.every(k=>v[k]==='pass');const correct=c.expected==='pass'?approved:!approved&&v[c.criterion]==='fail';results.push({id:c.id,expected:c.expected,criterion:c.criterion,correct,approved,verdict:v});}
 catch(e){results.push({id:c.id,correct:false,error:String(e.message||e)});}
 }
 return {total:results.length,correct:results.filter(r=>r.correct).length,ok:results.every(r=>r.correct),results};
}
if(require.main===module){if(process.env.HEBREO_RUN_LIVE_BENCHMARK!=='yes'){console.error('Live API benchmark requires explicit opt-in');process.exitCode=1;}else{Promise.resolve().then(()=>benchmark(createOpenAILinguisticReviewer())).then(r=>{console.log(JSON.stringify(r,null,2));process.exitCode=r.ok?0:1;}).catch(e=>{console.error(e.message);process.exitCode=1;});}}
module.exports={benchmark,cases};
