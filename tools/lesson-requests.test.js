const test=require('node:test'),assert=require('node:assert/strict');
const {validate,matches}=require('./lesson-requests');
function lesson(n){return {title:'Test',date:'2026-12-2'+n,words:Array.from({length:20},(_,i)=>['מִלָּה '+n+i,'test '+n+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo'])}}
test('multiple dates, both languages, aliases and counts',()=>{
 const first=lesson(3),next=lesson(4);
 validate(first,[]);validate(next,[first]);
 for(const change of [r=>r.words.pop(),r=>r.words[0][0]='מלה 30',r=>r.words[0][1]='another / test 30',r=>r.words[0][2]='Verbo']){
  const bad=structuredClone(next);change(bad);assert.throws(()=>validate(bad,[first]));
 }
});
test('full package must preserve selection and order',()=>{
 const r=lesson(3),l=structuredClone(r);for(const w of l.words)w.push('forms','example','meaning');
 matches(r,l);l.words.reverse();assert.throws(()=>matches(r,l));
});
