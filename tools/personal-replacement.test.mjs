import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePersonalReplacement} from '../js/personal-replacement-progress.js';
const old=['מַטְבֵּעַ','moneda','sustantivo','masculino','יֵשׁ מַטְבֵּעַ','Hay una moneda'];
const fresh=['סַכִּין','cuchillo','sustantivo','masculino','יֵשׁ סַכִּין','Hay un cuchillo'];
const other=['כּוֹס','vaso','sustantivo','femenino','יֵשׁ כּוֹס','Hay un vaso'];
const date='2026-12-24';
const id=(w,d)=>date+'|'+encodeURIComponent(w[0].normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,''))+'|'+d;
const fixture=()=>({lessons:[{date,words:[old,other]}],cards:{[id(old,'he')]:{reps:7},[id(old,'es')]:{reps:3},[id(other,'he')]:{reps:9}},history:[{id:id(old,'he')},{id:id(other,'he')}]});
test('replacement archives both directions and leaves other cards untouched',()=>{
 const state=fixture(),before=structuredClone(state);
 const result=preparePersonalReplacement({state,date,index:0,proposed:fresh});
 assert.deepEqual(state,before);
 assert.deepEqual(result.state.lessons[0].words[0],fresh);
 assert.deepEqual(result.state.cards,{[id(other,'he')]:{reps:9}});
 assert.equal(result.state.personalReplacementArchive[0].cards[id(old,'es')].reps,3);
 assert.deepEqual(result.state.history,[{id:id(other,'he')}]);
 assert.equal(result.plan.invalidate.length,4);
});
test('duplicate in current or historical catalog is rejected',()=>{
 assert.throws(()=>preparePersonalReplacement({state:fixture(),date,index:0,proposed:other}),/repetida/);
 assert.throws(()=>preparePersonalReplacement({state:fixture(),date,index:0,proposed:fresh,historicalWords:[fresh]}),/repetida/);
});
test('category change and existing new progress are rejected',()=>{
 assert.throws(()=>preparePersonalReplacement({state:fixture(),date,index:0,proposed:[...fresh.slice(0,2),'verbo',...fresh.slice(3)]}),/categoría/);
 const state=fixture();state.cards[id(fresh,'he')]={reps:1};
 assert.throws(()=>preparePersonalReplacement({state,date,index:0,proposed:fresh}),/progreso/);
});
