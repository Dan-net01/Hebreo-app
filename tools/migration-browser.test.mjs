import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indexedDB} from 'fake-indexeddb';
import {migrateLegacyState} from '../js/legacy-migration.js';
import {openReleaseStorage} from '../js/release-storage.js';
import {readActiveState,saveStudyState} from '../js/verified-state.js';
const raw=JSON.stringify({version:1,lessons:[{date:'2026-12-24',words:[['סֵפֶר','libro']]}],cards:{a:{s:4.2,d:5,due:123,reps:7}},history:[{id:'a',rating:3}]});
const storage={getItem:()=>raw};
test('migration preserves exact original and rejects conflicting study writes',async()=>{
 const result=await migrateLegacyState({storage,indexedDBImpl:indexedDB});
 assert.equal(result.status,'copied');assert.equal(result.cards,1);assert.equal(result.reviews,1);
 const db=await openReleaseStorage(indexedDB);
 try{
 assert.equal(await readActiveState(db),raw);
 assert.equal((await migrateLegacyState({storage,indexedDBImpl:indexedDB})).status,'already-migrated');
 const next=JSON.parse(raw);next.cards.a.reps++;
 const serialized=JSON.stringify(next);
 await saveStudyState(db,raw,serialized);
 await assert.rejects(saveStudyState(db,raw,raw),/Concurrent/);
 await assert.rejects(migrateLegacyState({storage,indexedDBImpl:indexedDB}),/differs/);
 assert.equal(await readActiveState(db),serialized);
 assert.equal(storage.getItem(),raw);
 }finally{db.close();}
});
