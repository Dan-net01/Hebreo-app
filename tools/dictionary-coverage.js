'use strict';
const fs=require('node:fs');
const readline=require('node:readline');
const {createDictionaryIndex}=require('./dictionary-index');
const {createNiqqudReference}=require('./niqqud-reference');
async function measureCoverage({path,sourceUrl,license,cases}){
 const records=[];
 for await(const line of readline.createInterface({input:fs.createReadStream(path),crlfDelay:Infinity})){
 if(line.trim())records.push(JSON.parse(line));
 }
 const review=createNiqqudReference({lookup:createDictionaryIndex(records,{sourceUrl,license})});
 const results=[];
 for(const c of cases){const v=await review({word:c.word});results.push({id:c.id,expected:c.expected,...v});}
 return {records:records.length,total:results.length,pass:results.filter(x=>x.decision==='pass').length,fail:results.filter(x=>x.decision==='fail').length,uncertain:results.filter(x=>x.decision==='uncertain').length,results};
}
if(require.main===module){
 const [path,sourceUrl,license]=process.argv.slice(2);
 if(!path||!sourceUrl||!license)throw Error('Usage: node tools/dictionary-coverage.js <jsonl> <source-url> <license>');
 const {cases}=require('./linguistic-holdout');
 measureCoverage({path,sourceUrl,license,cases:cases.filter(c=>c.expected==='pass'||c.criterion==='niqqud')}).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={measureCoverage};
