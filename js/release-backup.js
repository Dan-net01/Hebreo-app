function readStore(db,store,key){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).get(key);
  tx.oncomplete=()=>resolve(r.result);
  tx.onabort=()=>reject(tx.error||Error('Backup read aborted'));
 });
}
function validateState(raw){
 if(typeof raw!=='string')throw Error('Backup unavailable');
 const state=JSON.parse(raw);
 if(!state||state.version!==1||!Array.isArray(state.lessons)||!state.cards||typeof state.cards!=='object'||!Array.isArray(state.history))throw Error('Unsupported backup state');
 return state;
}
export async function prepareBackupExport(db,{date,now=new Date()}={}){
 const raw=await readStore(db,date?'backups':'state',date||'active');
 validateState(raw);
 const parts=new Intl.DateTimeFormat('es-AR',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(now);
 const day=['day','month','year'].map(type=>parts.find(p=>p.type===type).value).join('-');
 return {filename:'Copia de seguridad Hebreo Alef '+day+'.json',blob:new Blob([raw],{type:'application/json'})};
}
export async function previewRecovery(db,date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid backup date');
 const [currentRaw,backupRaw]=await Promise.all([readStore(db,'state','active'),readStore(db,'backups',date)]);
 const current=validateState(currentRaw),backup=validateState(backupRaw);
 return {date,current:{lessons:current.lessons.length,cards:Object.keys(current.cards).length,reviews:current.history.length},backup:{lessons:backup.lessons.length,cards:Object.keys(backup.cards).length,reviews:backup.history.length},backupRaw,warning:'Recovery preview only. No data has been replaced.'};
}
