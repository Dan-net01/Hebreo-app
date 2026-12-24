// Personal overrides are never written into signed lesson storage.
export function openPersonalCardStore(factory=globalThis.indexedDB){
 return new Promise((resolve,reject)=>{
  if(!factory)return reject(Error('IndexedDB no disponible'));
  const req=factory.open('hebreo-alef-personal-cards-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('cards');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>resolve(req.result);
 });
}
const roles=new Set(['image','hebrew','spanish','example']);
export function personalCardKey(date,hebrew){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||typeof hebrew!=='string'||!hebrew.trim())throw Error('Carta inválida');
 return date+'|'+encodeURIComponent(hebrew.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim());
}
export function validatePersonalMedia(role,blob){
 if(!roles.has(role)||!(blob instanceof Blob)||blob.size===0||blob.size>10*1024*1024)throw Error('Archivo inválido');
 const allowed=role==='image'?/^image\/(png|jpeg|webp)$/:/^audio\/(mpeg|mp4|ogg|webm|wav|x-wav)(;.*)?$/;
 if(!allowed.test(blob.type))throw Error('Formato no admitido');
}
export async function readPersonalCard(key,factory){
 const db=await openPersonalCardStore(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('cards','readonly'),req=tx.objectStore('cards').get(key);
  tx.oncomplete=()=>resolve(req.result??null);tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}
export async function savePersonalMedia({key,role,blob,expectedVersion=0},factory){
 validatePersonalMedia(role,blob);
 if(typeof key!=='string'||!key||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw Error('Identidad inválida');
 const db=await openPersonalCardStore(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('cards','readwrite'),store=tx.objectStore('cards'),req=store.get(key);
  let next,problem;
  req.onsuccess=()=>{
   const old=req.result??{version:0,media:{},history:[]};
   if(old.version!==expectedVersion){problem=Error('La carta cambió; volvé a abrirla');tx.abort();return}
   const history=[...old.history,{version:old.version,media:old.media}].slice(-5);
   next={version:old.version+1,media:{...old.media,[role]:blob},history};
   store.put(next,key);
  };
  tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(problem??tx.error??Error('No se guardó'));
 })}finally{db.close()}
}

export async function restorePersonalMedia({key,expectedVersion,targetVersion},factory){
 if(typeof key!=='string'||!key||!Number.isSafeInteger(expectedVersion)||!Number.isSafeInteger(targetVersion)||targetVersion<0)throw Error('Versión inválida');
 const db=await openPersonalCardStore(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('cards','readwrite'),store=tx.objectStore('cards'),req=store.get(key);
  let next,problem;
  req.onsuccess=()=>{
   const old=req.result;
   const target=old?.history.find(v=>v.version===targetVersion);
   if(!old||old.version!==expectedVersion||!target){problem=Error('Versión no disponible');tx.abort();return}
   next={version:old.version+1,media:{...target.media},history:[...old.history,{version:old.version,media:old.media}].slice(-5)};
   store.put(next,key);
  };
  tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(problem??tx.error??Error('No se restauró'));
 })}finally{db.close()}
}
