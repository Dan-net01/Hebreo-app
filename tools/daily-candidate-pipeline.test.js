const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createDailyCandidatePipeline}=require('./daily-candidate-pipeline');
const {criteria}=require('./linguistic-review');
const root=path.resolve(__dirname,'..');
const words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
const request={date:'2099-01-01',topic:'Synthetic fixture'};
const pass=()=>({...Object.fromEntries(criteria.map(k=>[k,'pass'])),evidenceByCriterion:Object.fromEntries(criteria.map(k=>[k,'synthetic test evidence']))});
test('candidate passes only after twenty independent review calls',async()=>{
 let count=0;
 const run=createDailyCandidatePipeline({root,propose:async()=>words,reviewWord:async({word})=>{assert.equal(word.length,6);count++;return pass()}});
 const result=await run(request);
 assert.equal(result.lesson.words.length,20);assert.equal(count,20);assert.ok(result.historical.length>=8);
});
test('uncertain criterion or missing evidence blocks candidate',async()=>{
 for(const result of [{...pass(),niqqud:'uncertain'},{...pass(),evidenceByCriterion:{}}]){
 let count=0;
 const run=createDailyCandidatePipeline({root,propose:async()=>words,reviewWord:async()=>{count++;return result}});
 await assert.rejects(run(request),/review blocked/);assert.equal(count,1);
 }
});
test('existing date makes no paid provider or review calls',async()=>{
 const never=async()=>{throw Error('unexpected call')};
 const run=createDailyCandidatePipeline({root,propose:never,reviewWord:never});
 await assert.rejects(run({...request,date:'2026-12-15'}),/Date already exists/);
});
