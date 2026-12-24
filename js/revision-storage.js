export function commitVerifiedRevision({db,expectedState,nextState,media,date,revision}){
 if(typeof expectedState!=='string'||typeof nextState!=='string'||!Array.isArray(media)||media.length!==81||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isSafeInteger(revision)||revision<2)throw Error('Invalid revision transaction');
 JSON.parse(expectedState);JSON.parse(nextState);
 const snapshot=media.map(m=>({path:m.path,bytes:m.bytes.slice(0)}));
 if(new Set(snapshot.map(m=>m.path)).size!==81||snapshot.some(m=>typeof m.path!=='string'||!m.path.startsWith('content/'+date+'/')))throw Error('Invalid revision asset paths');
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','media','backups'],'readwrite');
  const state=tx.objectStore('state'),assets=tx.objectStore('media'),backups=tx.objectStore('backups');
  let reason;
  tx.oncomplete=()=>resolve({date,revision,committed:true});
  tx.onabort=()=>reject(reason||tx.error||Error('Revision rolled back'));
  const read=state.get('active');
  read.onsuccess=()=>{try{
   if(read.result!==expectedState)throw Error('State changed; prepare revision again');
   backups.add(expectedState,'revision:'+date+':'+revision);
   // Preserve prior bytes before overwriting any active path.
   for(const m of snapshot){
    const old=assets.get(m.path);
    old.onsuccess=()=>{try{
     if(old.result!==undefined)backups.add(old.result,'revision-media:'+date+':'+revision+':'+m.path);
     assets.put(m.bytes,m.path);
    }catch(e){reason=e;tx.abort()}};
   }
   state.put(nextState,'active');
  }catch(e){reason=e;tx.abort()}};
 });
}
