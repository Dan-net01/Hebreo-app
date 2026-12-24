export function readActiveState(db){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readonly'),r=tx.objectStore('state').get('active');
  tx.oncomplete=()=>typeof r.result==='string'?resolve(r.result):reject(Error('Active state unavailable'));
  tx.onabort=()=>reject(tx.error||Error('Read aborted'));
 });
}
export function saveStudyState(db,expectedRaw,nextRaw){
 const before=JSON.parse(expectedRaw),after=JSON.parse(nextRaw);
 if(before.version!==1||after.version!==1||JSON.stringify(before.lessons)!==JSON.stringify(after.lessons)||!after.cards||typeof after.cards!=='object'||Array.isArray(after.cards)||!Array.isArray(after.history))throw Error('Invalid study state change');
 const protectedFields=s=>Object.fromEntries(Object.entries(s).filter(([k])=>k!=='cards'&&k!=='history'));
 if(JSON.stringify(protectedFields(before))!==JSON.stringify(protectedFields(after)))throw Error('Protected release state change');
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),r=store.get('active');
  let reason;
  tx.oncomplete=()=>resolve(nextRaw);
  tx.onabort=()=>reject(reason||tx.error||Error('Study save aborted'));
  r.onsuccess=()=>{try{if(r.result!==expectedRaw)throw Error('Concurrent state change');store.put(nextRaw,'active');}catch(e){reason=e;try{tx.abort()}catch(abortError){if(abortError.name!=='InvalidStateError')throw abortError;reject(reason)}}};
 });
}
