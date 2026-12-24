const test=require('node:test');
const assert=require('node:assert/strict');
const {createExperimentalReview}=require('./experimental-review');
const {createExperimentalPublisher}=require('./experimental-publisher');
const input={date:'2099-02-01',topic:'Fixture',db:{},producer:'producer',reviewer:'reviewer',trust:{producer:'producer'},expectedHead:'a'.repeat(40)};
test('review blocks malformed staged data before any signatures',async()=>{
 const bad=createExperimentalReview({produce:async()=>({candidate:{lesson:{date:'other'}},historical:[],readAsset:async()=>Buffer.from('x')}),reviewProviders:{linguistic:async()=>{throw Error('unexpected')},visual:async()=>{throw Error('unexpected')},transcribe:async()=>{throw Error('unexpected')},inspectAcoustics:async()=>{throw Error('unexpected')},alignDaily:async()=>{throw Error('unexpected')},inspectDailyAcoustics:async()=>{throw Error('unexpected')}}});
 await assert.rejects(bad(input),/Invalid staged production/);
});
test('review fails closed without independent verification providers',()=>{
 assert.throws(()=>createExperimentalReview({produce:()=>{},reviewProviders:{}}),/Independent daily acoustic provider required/);
});
test('publisher cannot call commit for invalid head',async()=>{
 const no=async()=>{throw Error('unexpected')};
 const publisher=createExperimentalPublisher({produce:no,reviewProviders:{
 linguistic:no,visual:no,transcribe:no,inspectAcoustics:no,alignDaily:no,inspectDailyAcoustics:async()=>({decision:'pass',evidence:'fixture'})
 },commitAtomically:no});
 await assert.rejects(publisher({...input,expectedHead:'bad'}),/Expected Git head required/);
});
test('publisher cannot commit if staged date differs',async()=>{
 let count=0;
 const no=async()=>{count++;throw Error('unexpected')};
 const publisher=createExperimentalPublisher({produce:async()=>({candidate:{lesson:{date:'other'}},historical:[],readAsset:no}),reviewProviders:{
 linguistic:no,visual:no,transcribe:no,inspectAcoustics:no,alignDaily:no,inspectDailyAcoustics:async()=>({decision:'pass',evidence:'fixture'})
 },commitAtomically:no});
 await assert.rejects(publisher(input),/Invalid staged production/);
 assert.equal(count,0);
});
