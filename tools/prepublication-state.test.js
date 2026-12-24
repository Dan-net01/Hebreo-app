const test=require('node:test');
const assert=require('node:assert/strict');
const {propose,replace,close,markPublished,deadline}=require('./prepublication-state');
const words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
const lesson={date:'2099-01-01',title:'Fixture',words};
const now=deadline(lesson.date)-7200000;
const draft=()=>propose({lesson,historical:[],now});
test('Israel deadline respects winter and summer',()=>{
 assert.equal(new Date(deadline('2026-12-24')).toISOString(),'2026-12-24T08:00:00.000Z');
 assert.equal(new Date(deadline('2026-07-24')).toISOString(),'2026-07-24T07:00:00.000Z');
});
test('replacement validates history and rejects stale digest',()=>{
 const s=draft(),next=structuredClone(lesson);next.words[0][0]='קַקַק';
 const n=replace({state:s,expected:s.digest,lesson:next,historical:[],now});
 assert.equal(n.version,2);assert.notEqual(n.digest,s.digest);
 assert.throws(()=>replace({state:n,expected:s.digest,lesson,historical:[],now}),/conflict/);
 assert.throws(()=>replace({state:s,expected:s.digest,lesson:next,historical:[{date:'2098-01-01',words:[next.words[0]]}],now}),/Duplicate/);
});
test('silence locks only at deadline and approval locks earlier',()=>{
 const s=draft();assert.throws(()=>close({state:s,expected:s.digest,now}),/cannot close/);
 const a=close({state:s,expected:s.digest,approved:true,now});assert.equal(a.selection,'explicit');
 const b=close({state:s,expected:s.digest,now:s.closesAt});assert.equal(b.selection,'timeout');
 for(const state of [a,b])assert.throws(()=>replace({state,expected:s.digest,lesson,historical:[],now}),/closed/);
});
test('publication receipt binds locked selection and blocks further edits',()=>{
 const s=draft(),locked=close({state:s,expected:s.digest,approved:true,now});
 assert.throws(()=>markPublished({state:locked,expected:s.digest,receipt:{lessonDigest:'bad',commitSha:'a'.repeat(40)}}),/receipt/);
 const p=markPublished({state:locked,expected:s.digest,receipt:{lessonDigest:s.digest,commitSha:'a'.repeat(40)}});
 assert.equal(p.status,'published');assert.throws(()=>replace({state:p,expected:p.digest,lesson,historical:[],now}),/closed/);
});
