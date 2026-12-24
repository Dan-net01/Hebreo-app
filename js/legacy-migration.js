import {openReleaseStorage} from './release-storage.js';
const KEY='hebreo-alef-local-v1';
function validate(raw){
 if(typeof raw!=='string')throw Error('Existing learning state unavailable');
 const s=JSON.parse(raw);
 if(s?.version!==1||!Array.isArray(s.lessons)||!s.cards||typeof s.cards!=='object'||Array.isArray(s.cards)||!Array.isArray(s.history))throw Error('Invalid legacy state');
 return s;
}
export async function migrateLegacyState({storage=globalThis.localStorage,indexedDBImpl=globalThis.indexedDB}={}){
 const raw=storage.getItem(KEY),legacy=validate(raw);
 const db=await openReleaseStorage(indexedDBImpl);
 try{
 const result=await new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','backups'],'readwrite'),state=tx.objectStore('state'),backups=tx.objectStore('backups');
  let reason,status;
  tx.oncomplete=()=>resolve(status);
  tx.onabort=()=>reject(reason||tx.error||Error('Migration aborted'));
  const read=state.get('active');
  read.onsuccess=()=>{
   try{
    if(storage.getItem(KEY)!==raw)throw Error('Legacy state changed; retry with app idle');
    if(read.result!==undefined){
     validate(read.result);
     if(read.result!==raw)throw Error('Existing migrated state differs; reconciliation required');
     status='already-migrated';return;
    }
    backups.add(raw,'legacy-original-v1');
    state.add(raw,'active');
    status='copied';
   }catch(e){reason=e;tx.abort();}
  };
 });
 const copied=await new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readonly'),r=tx.objectStore('state').get('active');
  tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);
 });
 if(copied!==raw||storage.getItem(KEY)!==raw)throw Error('Migration verification mismatch; original retained');
 return {status:result,lessons:legacy.lessons.length,cards:Object.keys(legacy.cards).length,reviews:legacy.history.length,originalRetained:true};
 }finally{db.close();}
}
