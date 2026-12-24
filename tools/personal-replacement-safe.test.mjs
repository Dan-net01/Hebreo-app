import test from 'node:test';
import assert from 'node:assert/strict';
import {planIsolatedPersonalReplacement,studyIds,identity} from '../js/personal-replacement-safe.js';
import {replacePersonalCardAtomically} from '../js/personal-replacement-guard.js';
const old=['מַטְבֵּעַ','moneda','sustantivo','masculino','זֶה מַטְבֵּעַ','Esto es una moneda'];
const next=['סַכִּין','cuchillo','sustantivo','masculino','זֶה סַכִּין','Esto es un cuchillo'];
const other=['כּוֹס','vaso','sustantivo','femenino','זֹאת כּוֹס','Esto es un vaso'];
const date='2026-12-24';
const base=()=>({version:1,lessons:[{date,title:'Objetos',words:[old,other]}],cards:{[studyIds(date,old)[0]]:{reps:6},[studyIds(date,old)[1]]:{reps:4},[studyIds(date,other)[0]]:{reps:8}},history:[{id:studyIds(date,old)[0]},{id:studyIds(date,other)[0]}]});
test('signed lessons remain unchanged and progress for both directions is archived',()=>{
 const state=base(),before=structuredClone(state);
 const out=planIsolatedPersonalReplacement({state,date,index:0,proposed:next});
 assert.deepEqual(state,before);assert.deepEqual(out.next.lessons,before.lessons);
 assert.equal(out.next.personalArchivedProgress[0].cards[studyIds(date,old)[1]].reps,4);
 assert.deepEqual(out.next.cards,{[studyIds(date,other)[0]]:{reps:8}});
 assert.deepEqual(out.next.history,[{id:studyIds(date,other)[0]}]);
 assert.deepEqual(out.plan.invalidate,['image','hebrew','spanish','example']);
});
test('duplicate effective personal words and historical words block replacements',()=>{
 const state=base();
 assert.throws(()=>planIsolatedPersonalReplacement({state,date,index:0,proposed:next,overrides:{[identity(date,other)]:{word:next}}}),/repetida/);
 assert.throws(()=>planIsolatedPersonalReplacement({state,date,index:0,proposed:next,historicalWords:[next]}),/repetida/);
});
test('new card identity already carrying progress blocks replacement',()=>{
 const state=base();state.cards[studyIds(date,next)[0]]={reps:1};
 assert.throws(()=>planIsolatedPersonalReplacement({state,date,index:0,proposed:next}),/historial/);
});
test('cross-database attempt fails closed',()=>{
 assert.throws(()=>replacePersonalCardAtomically({studyDB:{},cardDB:{},date,index:0,proposed:next}),/bloqueado/);
});
