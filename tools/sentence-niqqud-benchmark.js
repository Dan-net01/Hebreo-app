'use strict';
const {createOpenAISentenceNiqqud}=require('./openai-sentence-niqqud');
const cases=[
 ['door-valid','דֶּלֶת','puerta','Sustantivo','delet','הַדֶּלֶת פְּתוּחָה','La puerta está abierta','pass'],
 ['book-valid','סֵפֶר','libro','Sustantivo','sefer','הַסֵּפֶר חָדָשׁ','El libro es nuevo','pass'],
 ['house-valid','בַּיִת','casa','Sustantivo','bayit','הַבַּיִת גָּדוֹל','La casa es grande','pass'],
 ['water-valid','מַיִם','agua','Sustantivo','mayim','אֲנִי שׁוֹתֶה מַיִם','Bebo agua','pass'],
 ['child-valid','יֶלֶד','niño','Sustantivo','yeled','הַיֶּלֶד קוֹרֵא','El niño lee','pass'],
 ['window-valid','חַלּוֹן','ventana','Sustantivo','jalon','הַחַלּוֹן סָגוּר','La ventana está cerrada','pass'],
 ['door-wrong-vowel','דֶּלֶת','puerta','Sustantivo','delet','הַדֶּלֶת פָּתוּחָה','La puerta está abierta','fail'],
 ['book-wrong-vowel','סֵפֶר','libro','Sustantivo','sefer','הַסָּפֶר חָדָשׁ','El libro es nuevo','fail'],
 ['house-wrong-vowel','בַּיִת','casa','Sustantivo','bayit','הַבַּיִת גֶּדוֹל','La casa es grande','fail'],
 ['water-wrong-vowel','מַיִם','agua','Sustantivo','mayim','אֲנִי שׁוֹתֶה מֵיִם','Bebo agua','fail'],
 ['child-wrong-vowel','יֶלֶד','niño','Sustantivo','yeled','הַיָּלֶד קוֹרֵא','El niño lee','fail'],
 ['window-wrong-vowel','חַלּוֹן','ventana','Sustantivo','jalon','הַחֶלּוֹן סָגוּר','La ventana está cerrada','fail'],
 ['partial','דֶּלֶת','puerta','Sustantivo','delet','הַדֶּלֶת פתוחה','La puerta está abierta','fail'],
 ['unpointed','דֶּלֶת','puerta','Sustantivo','delet','הדלת פתוחה','La puerta está abierta','fail']
].map(([id,...rest])=>({id,word:rest.slice(0,6),expected:rest[6]}));
async function benchmark(review){
 let correct=0,falseApprovals=0;
 for(const c of cases){const v=await review({word:c.word});const ok=v.decision===c.expected;if(ok)correct++;if(c.expected==='fail'&&v.decision==='pass')falseApprovals++;console.log(JSON.stringify({id:c.id,expected:c.expected,actual:v.decision,evidence:v.evidence,ok}));}
 const result={total:cases.length,correct,falseApprovals};console.log(JSON.stringify(result));return result;
}
if(require.main===module){if(process.env.HEBREO_RUN_LIVE_BENCHMARK!=='yes')throw Error('Explicit live benchmark opt-in required');benchmark(createOpenAISentenceNiqqud()).then(r=>{if(r.correct!==r.total)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});}
module.exports={cases,benchmark};
