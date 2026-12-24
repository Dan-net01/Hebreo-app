export function openReleaseStorage(indexedDBImpl=globalThis.indexedDB){
 return new Promise((resolve,reject)=>{
  const request=indexedDBImpl.open('hebreo-alef-verified-releases',1);
  request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('state');db.createObjectStore('media');db.createObjectStore('backups');};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Storage upgrade blocked'));
  request.onsuccess=()=>resolve(request.result);
 });
}
export function commitVerifiedRelease({db,expectedState,nextState,media,date}){
 if(typeof expectedState!=='string'||typeof nextState!=='string'||!Array.isArray(media)||media.length!==81||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid transaction');
 JSON.parse(expectedState);JSON.parse(nextState);
 const snapshot=media.map(m=>({path:m.path,bytes:m.bytes.slice(0)}));
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','media','backups'],'readwrite');
  const state=tx.objectStore('state'),assets=tx.objectStore('media'),backups=tx.objectStore('backups');
  let reason;
  tx.oncomplete=()=>resolve({date,committed:true});
  tx.onabort=()=>reject(reason||tx.error||Error('Update rolled back'));
  const read=state.get('active');
  read.onsuccess=()=>{
   try{
    if(read.result!==expectedState)throw Error('State changed; prepare update again');
    backups.add(expectedState,date);
    for(const m of snapshot)assets.add(m.bytes,m.path);
    state.put(nextState,'active');
   }catch(e){reason=e;tx.abort();}
  };
 });
}
export function initializeReleaseState(db,serialized){
 JSON.parse(serialized);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite');
  const store=tx.objectStore('state'),read=store.get('active');
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error||Error('Initialization aborted'));
  read.onsuccess=()=>{if(read.result===undefined)store.add(serialized,'active');};
 });
}

 // Repair only bytes authenticated by the caller; preserve the entire active state.
export function repairVerifiedMedia({db,expectedState,media}){
 if(typeof expectedState!=='string'||!Array.isArray(media)||media.length!==81)throw Error('Invalid repair');
 const snapshot=media.map(m=>({path:m.path,bytes:m.bytes.slice(0)}));
 return new Promise((resolve,reject)=>{
 const tx=db.transaction(['state','media'],'readwrite'),state=tx.objectStore('state'),assets=tx.objectStore('media');
 let reason;
 tx.oncomplete=()=>resolve({repaired:snapshot.length});
 tx.onabort=()=>reject(reason||tx.error||Error('Repair rolled back'));
 const read=state.get('active');
 read.onsuccess=()=>{try{
 if(read.result!==expectedState)throw Error('State changed during repair');
 for(const m of snapshot)assets.put(m.bytes,m.path);
 }catch(e){reason=e;tx.abort()}};
 });
}
