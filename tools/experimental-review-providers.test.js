'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {configureExperimentalReviewProviders}=require('./experimental-review-providers');
test('acoustic cache reuses exact approved audio but not changed reference or bytes',async()=>{
 const entries=new Map();let calls=0;
 const config={allowPaid:true,reviewerKey:'fixture-reviewer',producerKey:'fixture-producer',linguisticModel:'fixture-text',visionModel:'fixture-vision',transcriptionModel:'fixture-transcribe',acousticModel:'fixture-audio',alignDaily:async()=>{},inspectDailyAcoustics:async()=>{},maxRequests:4,cache:{version:'v1',key:Buffer.alloc(32,9),read:async id=>entries.get(id),write:async(id,v)=>entries.set(id,v)},fetchImpl:async()=>{
 calls++;return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({clarity:{decision:'pass',evidence:'fixture audible evidence'}})}}]})};
 }};
 const {inspectAcoustics}=configureExperimentalReviewProviders(config);
 const input={bytes:Buffer.from('audio'),reference:{language:'he',text:'שלום'},criteria:['clarity'],profile:'word'};
 await inspectAcoustics(input);await inspectAcoustics(input);assert.equal(calls,1);
 await inspectAcoustics({...input,bytes:Buffer.from('changed')});
 await inspectAcoustics({...input,reference:{language:'he',text:'בית'}});
 assert.equal(calls,3);
});
test('paid review configuration rejects implicit authorization',()=>{
 assert.throws(()=>configureExperimentalReviewProviders(),/Explicit paid execution approval/);
});
