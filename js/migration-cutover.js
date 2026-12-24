import {openReleaseStorage,initializeReleaseState} from './release-storage.js';
import {inspectMigrationAuthority} from './migration-authority.js';
import {migrateLegacyState} from './legacy-migration.js';
// Call only with the legacy application closed. Never delete or rewrite its source.
export async function openMigratedStudy({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB,initialState,confirmMigration=false}={}){
 const db=await openReleaseStorage(indexedDBImpl);
 try{
  let authority=await inspectMigrationAuthority(db,{storage});
  if(authority.status==='migration-required'){
   if(confirmMigration!==true)throw Error('Explicit migration confirmation required');
   await migrateLegacyState({storage,indexedDBImpl});
   authority=await inspectMigrationAuthority(db,{storage});
  }
  if(authority.status==='fresh'){
   if(typeof initialState!=='string')throw Error('Initial state required');
   const s=JSON.parse(initialState);
   if(s?.version!==1||!Array.isArray(s.lessons)||!s.cards||typeof s.cards!=='object'||Array.isArray(s.cards)||Object.keys(s.cards).length||!Array.isArray(s.history)||s.history.length)throw Error('Invalid fresh state');
   // Fresh initialization is deliberately separate from legacy migration.
   // Do not enable this route until persistent fresh-install authority is implemented.
   throw Error('Fresh installation requires separate initialization protocol');
  }
  if(authority.status!=='migrated')throw Error('Migration reconciliation required; original retained');
  return {db,state:JSON.parse(authority.active)};
 }catch(e){db.close();throw e}
}
