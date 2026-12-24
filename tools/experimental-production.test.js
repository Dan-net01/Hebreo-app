const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createExperimentalProduction,configureOpenAIProduction}=require('./experimental-production');
const {criteria}=require('./linguistic-review');
const words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
const pass=()=>({...Object.fromEntries(criteria.map(k=>[k,'pass'])),evidenceByCriterion:Object.fromEntries(criteria.map(k=>[k,'synthetic evidence']))});
const root=path.resolve(__dirname,'..'),request={date:'2099-01-01',topic:'Fixture'};
test('production completes consensus before any media',async()=>{
 let a=0,b=0;
 const run=createExperimentalProduction({root,propose:async()=>words,primary:async()=>{a++;return pass()},secondary:async()=>{b++;return pass()},media:{image:async()=>{assert.equal(a,20);assert.equal(b,20);return Buffer.from([137,80,78,71,13,10,26,10])},speech:async()=>Buffer.from('ID3fixture')},assembleDaily:async()=>Buffer.from('ID3daily')});
 assert.equal((await run(request)).candidate.assets.length,81);
});
test('disagreement prevents all media',async()=>{
 const never=async()=>{throw Error('unexpected media')};
 const run=createExperimentalProduction({root,propose:async()=>words,primary:async()=>pass(),secondary:async()=>({...pass(),translation:'fail'}),media:{image:never,speech:never},assembleDaily:never});
 await assert.rejects(run(request),/Independent linguistic review blocked/);
});
test('paid configuration fails closed',()=>{
 assert.throws(()=>configureOpenAIProduction({}),/Explicit paid/);
 assert.throws(()=>configureOpenAIProduction({allowPaid:true}),/Separate credentials/);
});
