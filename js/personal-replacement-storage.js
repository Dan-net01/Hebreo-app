import {preparePersonalReplacement} from './personal-replacement-progress.js';
// This database is separate from signed releases. A future study adapter must
// reconcile official updates and use this snapshot as its effective state.
export function openPersonalStudyStorage(factory=globalThis.indexedDB){
 return new Promise((resolve,reject)=>{
  const req=factory.open('hebreo-alef-personal-study-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('state');
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Almacenamiento bloqueado'));req.onsuccess=()=>resolve(req.result);
 });
}
export async function commitPersonalReplacement({expectedState,date,index,proposed,historicalWords},factory){
 if(typeof expectedState!=='string')throw Error('Estado esperado inválido');
 const result=preparePersonalReplacement({state:JSON.parse(expectedState),date,index,proposed,historicalWords});
 const next=JSON.stringify(result.state);
 const db=await openPersonalStudyStorage(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),read=store.get('active');
  let problem;
  read.onsuccess=()=>{
   if(read.result!==expectedState){problem=Error('Estado personal no inicializado o modificado');tx.abort();return}
   store.put(next,'active');
  };
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(problem??tx.error??Error('Reemplazo cancelado'));
 })}finally{db.close()}
}

export async function initializePersonalStudy(serialized,factory){
 const parsed=JSON.parse(serialized);
 if(!Array.isArray(parsed.lessons)||!parsed.cards||!Array.isArray(parsed.history))throw Error('Estado de estudio inválido');
 const db=await openPersonalStudyStorage(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),read=store.get('active');
  let active;
  read.onsuccess=()=>{active=read.result??serialized;if(read.result===undefined)store.add(active,'active')};
  tx.oncomplete=()=>resolve(active);tx.onabort=()=>reject(tx.error??Error('Inicialización cancelada'));
 })}finally{db.close()}
}
export async function readPersonalStudy(factory){
 const db=await openPersonalStudyStorage(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readonly'),read=tx.objectStore('state').get('active');
  tx.oncomplete=()=>resolve(read.result??null);tx.onabort=()=>reject(tx.error??Error('Lectura cancelada'));
 })}finally{db.close()}
}
