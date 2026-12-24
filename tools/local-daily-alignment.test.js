'use strict';
const {createLocalDailyAlignment}=require('./local-daily-alignment');
const {createDailyAudioAlignment}=require('./daily-audio-alignment');
const test=require('node:test');
const assert=require('node:assert/strict');
const expected=Array.from({length:100},(_,i)=>({language:i%5===1||i%5===3?'es':'he',text:i%5===1||i%5===3?'hola':'שלום'}));
const segments=expected.map((s,i)=>({...s,start:i*3,end:i*3+1}));
const fixture={duration:298,complete:true,segments};
const adapter=v=>createLocalDailyAlignment({executable:process.execPath,args:['-e','process.stdin.resume();process.stdin.on("end",()=>console.log('+JSON.stringify(JSON.stringify(v))+'))']});
const input={bytes:Buffer.from('fixture'),expected,criterion:'daily'};
test('offline daily adapter validates all 100 segments and 99 gaps',async()=>{
 const run=createDailyAudioAlignment({align:adapter(fixture)});
 assert.equal((await run(input)).decision,'pass');
});
test('wrong language, missing segment or incorrect pause blocks approval',async()=>{
 for(const v of [
 {...fixture,segments:segments.map((s,i)=>i===1?{...s,language:'he'}:s)},
 {...fixture,segments:segments.slice(0,99)},
 {...fixture,segments:segments.map((s,i)=>i===1?{...s,start:s.start+.5}:s)}
 ]){
 const run=createDailyAudioAlignment({align:adapter(v)});
 assert.equal((await run(input)).decision,'uncertain');
 }
});
test('invalid process output is rejected',async()=>{
 await assert.rejects(adapter({duration:901,complete:true,segments})(input),/Invalid daily alignment output/);
});
