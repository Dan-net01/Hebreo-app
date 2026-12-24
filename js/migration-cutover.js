import {openReleaseStorage} from './release-storage.js';
import {inspectMigrationAuthority} from './migration-authority.js';
import {migrateLegacyState} from './legacy-migration.js';
// Call only with the legacy application closed. Never delete or rewrite its source.
export async function openMigratedStudy({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB,initialState,confirmMigration=false}={}){
 const db=await openReleaseStorage(indexedDBImpl);
 try{
  let authority=await inspectMigrationAuthority(db,{storage});
  if(authority.status==='migration-required'){
   const approved=typeof confirmMigration==='function'?await confirmMigration():confirmMigration;
   if(approved!==true)throw Error('Explicit migration confirmation required');
   await migrateLegacyState({storage,indexedDBImpl});
   authority=await inspectMigrationAuthority(db,{storage});
  }
  if(authority.status==='fresh'){
   if(typeof initialState!=='string')throw Error('Initial state required');
   const s=JSON.parse(initialState);
   if(s?.version!==1||!Array.isArray(s.lessons)||!s.cards||typeof s.cards!=='object'||Array.isArray(s.cards)||Object.keys(s.cards).length||!Array.isArray(s.history)||s.history.length)throw Error('Invalid fresh state');
   await new Promise((resolve,reject)=>{
    const tx=db.transaction(['state','backups'],'readwrite'),state=tx.objectStore('state'),backups=tx.objectStore('backups');
    let reason;
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(reason||tx.error||Error('Fresh initialization aborted'));
    const a=state.get('active'),b=backups.get('legacy-original-v1'),c=backups.get('fresh-original-v1');
    c.onsuccess=()=>{
     try{
      if(storage.getItem('hebreo-alef-local-v1')!==null||a.result!==undefined||b.result!==undefined||c.result!==undefined)throw Error('Installation state changed');
      state.add(initialState,'active');backups.add(initialState,'fresh-original-v1');
     }catch(e){reason=e;tx.abort()}
    };
   });
   authority=await inspectMigrationAuthority(db,{storage});
  }
  if(!['migrated','initialized'].includes(authority.status))throw Error('Migration reconciliation required; original retained');
  return {db,state:JSON.parse(authority.active)};
 }catch(e){db.close();throw e}
}
