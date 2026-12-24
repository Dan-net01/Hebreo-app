import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {openReleaseStorage,initializeReleaseState} from '../js/release-storage.js';
import {readActiveState} from '../js/verified-state.js';
import {personalCardKey,migrateLegacyPersonalCards,readPersonalCard,savePersonalCorrection,replacePersonalCard,restorePersonalMedia,resetPersonalCard,savePersonalMedia} from '../js/personal-card-store.js';
globalThis.IDBKeyRange=IDBKeyRange;
const date='2026-12-24';
const old=['מַטְבֵּעַ','moneda','sustantivo','masculino','יֵשׁ מַטְבֵּעַ','Hay una moneda'];
const next=['סַכִּין','cuchillo','sustantivo','masculino','יֵשׁ סַכִּין','Hay un cuchillo'];
const other=['כּוֹס','vaso','sustantivo','femenino','יֵשׁ כּוֹס','Hay un vaso'];
const norm=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
const id=(w,d)=>date+'|'+encodeURIComponent(norm(w[0]))+'|'+d;
const key=personalCardKey(date,old[0]);
const fixture=()=>({version:1,lessons:[{date,title:'Objetos',words:[old,other]}],cards:{[id(old,'he')]:{reps:6},[id(old,'es')]:{reps:4},[id(other,'he')]:{reps:9}},history:[{id:id(old,'he')},{id:id(other,'he')}]});
async function setup(){
 const factory=new IDBFactory();
 const db=await openReleaseStorage({open:(_,v)=>factory.open('hebreo-alef-study-sandbox-v1',v)});
 await initializeReleaseState(db,JSON.stringify(fixture()));
 return {factory,db};
}
test('one transaction replaces card, archives both decks and preserves signed lessons',async()=>{
 const {factory,db}=await setup();
 try{
  const before=JSON.parse(await readActiveState(db));
  const result=await replacePersonalCard({key,date,index:0,proposed:next,expectedVersion:0},factory);
  assert.equal(result.row.version,1);
  assert.deepEqual(result.row.word,next);
  assert.equal(result.row.media.image,undefined);
  assert.deepEqual(result.row.invalidated,['image','hebrew','spanish','example']);
  const after=JSON.parse(await readActiveState(db));
  assert.deepEqual(after.lessons,before.lessons);
  assert.equal(after.cards[id(old,'he')],undefined);
  assert.equal(after.cards[id(old,'es')],undefined);
  assert.deepEqual(after.cards[id(other,'he')],before.cards[id(other,'he')]);
  assert.equal(after.personalArchivedProgress[0].cards[id(old,'he')].reps,6);
  assert.equal(after.personalArchivedProgress[0].cards[id(old,'es')].reps,4);
  assert.deepEqual(after.history,[{id:id(other,'he')}]);
  assert.deepEqual((await readPersonalCard(key,factory)).word,next);
 }finally{db.close()}
});
test('same version concurrent replacements cannot both commit',async()=>{
 const {factory,db}=await setup();
 try{
  const a=replacePersonalCard({key,date,index:0,proposed:next,expectedVersion:0},factory);
  const b=replacePersonalCard({key,date,index:0,proposed:next,expectedVersion:0},factory);
  const outcomes=await Promise.allSettled([a,b]);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);
  const active=JSON.parse(await readActiveState(db));
  assert.equal(active.personalArchivedProgress.length,1);
 }finally{db.close()}
});
test('duplicate word aborts both personal and study state writes',async()=>{
 const {factory,db}=await setup();
 try{
  const before=await readActiveState(db);
  await assert.rejects(replacePersonalCard({key,date,index:0,proposed:other,expectedVersion:0},factory),/repetida/);
  assert.equal(await readActiveState(db),before);
  assert.equal(await readPersonalCard(key,factory),null);
 }finally{db.close()}
});
test('manual edit retains progress but invalidates old translations; restored identity archives new progress',async()=>{
 const {factory,db}=await setup();
 try{
  const edited=[...old];edited[1]='una moneda';
  const a=await savePersonalCorrection({key,original:old,proposed:edited,otherWords:[other],expectedVersion:0,meaningConfirmed:true},factory);
  assert.equal(a.version,1);assert.deepEqual(a.invalidated,['spanish','image']);
  assert.equal(JSON.parse(await readActiveState(db)).cards[id(old,'he')].reps,6);
  const replaced=await replacePersonalCard({key,date,index:0,proposed:next,expectedVersion:1},factory);
  assert.equal(replaced.row.version,2);
  const prior=await restorePersonalMedia({key,expectedVersion:2,targetVersion:1},factory);
  assert.deepEqual(prior.word,edited);
  assert.equal(prior.version,3);
  const after=JSON.parse(await readActiveState(db));
  assert.equal(after.personalArchivedProgress.length,2);
  assert.deepEqual(after.lessons[0].words[0],old);
 }finally{db.close()}
});
test('media replacement is CAS-protected and original restoration resets a replaced meaning',async()=>{
 const {factory,db}=await setup();
 try{
  const blob=new Blob([new Uint8Array([1,2,3,4])],{type:'audio/mpeg'});
  const first=await savePersonalMedia({key,role:'hebrew',blob,expectedVersion:0},factory);
  assert.equal(first.version,1);
  await assert.rejects(savePersonalMedia({key,role:'hebrew',blob,expectedVersion:0},factory),/cambió/);
  const replaced=await replacePersonalCard({key,date,index:0,proposed:next,expectedVersion:1},factory);
  assert.equal(replaced.row.media.hebrew,undefined);
  const reset=await resetPersonalCard({key,expectedVersion:2},factory);
  assert.equal(reset.word,null);
  assert.deepEqual(reset.media,{});
  assert.equal(JSON.parse(await readActiveState(db)).personalArchivedProgress.length,2);
 }finally{db.close()}
});
test('legacy editor blobs migrate without removing old data',async()=>{
 const {factory,db}=await setup();
 try{
  const req=factory.open('hebreo-alef-personal-cards-v1',1);
  const oldDb=await new Promise((resolve,reject)=>{
   req.onupgradeneeded=()=>req.result.createObjectStore('cards');
   req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
  });
  const legacy={version:4,word:[...old],media:{image:new Blob([new Uint8Array([1,2])],{type:'image/png'})},history:[],invalidated:[]};
  await new Promise((resolve,reject)=>{
   const tx=oldDb.transaction('cards','readwrite');
   tx.objectStore('cards').put(legacy,key);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  oldDb.close();
  assert.equal(await migrateLegacyPersonalCards(factory),1);
  assert.equal((await readPersonalCard(key,factory)).version,4);
  const originalReq=factory.open('hebreo-alef-personal-cards-v1',1);
  const saved=await new Promise((resolve,reject)=>{
   originalReq.onsuccess=()=>{
    const d=originalReq.result,tx=d.transaction('cards','readonly'),q=tx.objectStore('cards').get(key);
    tx.oncomplete=()=>{d.close();resolve(q.result)};tx.onabort=()=>reject(tx.error);
   };
   originalReq.onerror=()=>reject(originalReq.error);
  });
  assert.equal(saved.version,4);
 }finally{db.close()}
});
