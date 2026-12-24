// Read-only cutover inspection. Never overwrite or delete legacy progress.
export async function inspectMigrationAuthority(db,{storage=globalThis.localStorage}={}){
 const key='hebreo-alef-local-v1';
 const legacy=storage.getItem(key);
 const {active,original,fresh}=await new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','backups'],'readonly');
  const a=tx.objectStore('state').get('active');
  const b=tx.objectStore('backups').get('legacy-original-v1');
  const c=tx.objectStore('backups').get('fresh-original-v1');
  tx.oncomplete=()=>resolve({active:a.result,original:b.result,fresh:c.result});
  tx.onabort=()=>reject(tx.error||Error('Authority inspection aborted'));
 });
 if(storage.getItem(key)!==legacy)throw Error('Legacy state changed during inspection');
 function valid(raw){
  if(typeof raw!=='string')return false;
  try{const s=JSON.parse(raw);return s?.version===1&&Array.isArray(s.lessons)&&s.cards&&typeof s.cards==='object'&&!Array.isArray(s.cards)&&Array.isArray(s.history)}catch{return false}
 }
 if(active===undefined&&original===undefined&&fresh===undefined){
  if(legacy===null)return {status:'fresh'};
  if(valid(legacy))return {status:'migration-required'};
 }
 if(valid(active)&&valid(fresh)&&original===undefined&&legacy===null)return {status:'initialized',active};
 if(valid(active)&&valid(original)&&fresh===undefined&&legacy===original)return {status:'migrated',active};
 // A missing or changed source, invalid snapshot, or partial migration is not safe to resolve automatically.
 return {status:'reconciliation-required'};
}
