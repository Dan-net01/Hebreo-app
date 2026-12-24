const test=require('node:test');
const assert=require('node:assert/strict');
const {createDailyLessonGenerator}=require('./daily-lesson-generator');
const letters=[...'אבגדהוזחטיכלמנסעפצקרשת'];
const words=Array.from({length:20},(_,i)=>['מַ'+letters[i]+'ב','gloss '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','ma','מַשְׁפָּט','ejemplo']);
const request={date:'2026-12-25',topic:'Fixture',historical:[]};
test('exact quotas and category ordering',async()=>{
 const generate=createDailyLessonGenerator({propose:async()=>words.slice().reverse()});
 const {lesson}=await generate(request);
 assert.deepEqual(lesson.words.map(w=>w[2]),words.map(w=>w[2]));
});
test('historical and within-batch duplicates replaced before acceptance',async()=>{
 const historical=[{date:'2026-12-24',words:[words[0]]}];
 const replacement=['תַּת','replacement','Sustantivo','tat','מַשְׁפָּט','ejemplo'];
 let calls=0;
 const generate=createDailyLessonGenerator({propose:async({remaining,excluded})=>{
  calls++;
  assert.ok(excluded.includes('מאב'));
  if(calls===1)return [words[0],...words,words[1]];
  assert.equal(remaining.Sustantivo,1);return [replacement];
 }});
 const {lesson}=await generate({...request,historical});
 assert.equal(calls,2);assert.equal(lesson.words.length,20);
 assert.ok(!lesson.words.some(w=>w[0]===words[0][0]));
});
test('incomplete selection fails closed after bounded attempts',async()=>{
 let calls=0;const generate=createDailyLessonGenerator({maxAttempts:2,propose:async()=>{calls++;return words.slice(0,3)}});
 await assert.rejects(generate(request),/generation blocked/);assert.equal(calls,2);
});
test('existing date rejected without provider call',async()=>{
 const generate=createDailyLessonGenerator({propose:async()=>{throw Error('must not call')}});
 await assert.rejects(generate({...request,historical:[{date:request.date,words:[]}]}),/Date already exists/);
});
