'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createLocalTranscription}=require('./local-transcription');
const input={bytes:Buffer.from('fixture'),expected:{language:'he',text:'שָׁלוֹם'},criterion:'hebrewAudio'};
const adapter=(code,timeoutMs=3000)=>createLocalTranscription({executable:process.execPath,args:['-e',code],timeoutMs});
test('offline transcript agrees with pointed reference',async()=>{
 const run=adapter("process.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({text:'שלום'})))");
 assert.equal((await run(input)).decision,'pass');
});
test('wrong transcript cannot pass',async()=>{
 const run=adapter("process.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({text:'בית'})))");
 assert.equal((await run(input)).decision,'uncertain');
});
test('invalid response and subprocess failure block review',async()=>{
 await assert.rejects(adapter("process.stdin.resume();process.stdin.on('end',()=>console.log('invalid'))")(input));
 await assert.rejects(adapter("process.stdin.resume();process.stdin.on('end',()=>process.exit(2))")(input),/Local transcription failed/);
});
test('timeout and daily audio fail closed',async()=>{
 await assert.rejects(adapter("process.stdin.resume();setInterval(()=>{},1000)",100)(input),/timeout/);
 await assert.rejects(adapter("throw Error('unexpected')")({...input,criterion:'daily'}),/Invalid local transcription input/);
});
