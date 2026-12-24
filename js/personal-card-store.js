import {planPersonalWordEdit} from './personal-word-plan.js';
import {planIsolatedPersonalReplacement,identity,studyIds} from './personal-replacement-safe.js';
// Experimental study and personal media MUST share one IndexedDB transaction.
const DB='hebreo-alef-study-sandbox-v1', PREFIX='personal-card|';
const roles=new Set(['image','hebrew','spanish','example']);
const norm=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
export function personalCardKey(date,hebrew){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||typeof hebrew!=='string'||!hebrew.trim())throw Error('Carta inválida');
 return date+'|'+encodeURIComponent(norm(hebrew));
}
export function validatePersonalMedia(role,blob){
 if(!roles.has(role)||!(blob instanceof Blob)||blob.size===0||blob.size>10*1024*1024)throw Error('Archivo inválido');
 const allowed=role==='image'?/^image\/(png|jpeg|webp)$/:/^audio\/(mpeg|mp4|ogg|webm|wav|x-wav)(;.*)?$/;
 if(!allowed.test(blob.type))throw Error('Formato no admitido');
}
export function openPersonalCardStore(factory=globalThis.indexedDB){
 return new Promise((resolve,reject)=>{
  if(!factory) return reject(Error('IndexedDB no disponible'));
  const req=factory.open(DB,1);
  req.onupgradeneeded=()=>{for(const name of ['state','media','backups'])if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name)};
  req.onerror=()=>reject(req.error||Error('Almacenamiento inaccesible'));
  req.onblocked=()=>reject(Error('Cerrá las otras pestañas del editor'));
  req.onsuccess=()=>{const db=req.result;
   if(!['state','media','backups'].every(n=>db.objectStoreNames.contains(n))){db.close();reject(Error('Almacenamiento incompatible'));return}
   resolve(db);
  };
 });
}
const storageKey=key=>PREFIX+key;
function readStore(db,store,key){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,'readonly'),req=tx.objectStore(store).get(key);
  tx.oncomplete=()=>resolve(req.result??null);
  tx.onabort=()=>reject(tx.error??Error('Lectura cancelada'));
 });
}
async function legacyRows(factory){
 return new Promise((resolve,reject)=>{
  const req=factory.open('hebreo-alef-personal-cards-v1',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('cards'))req.result.createObjectStore('cards')};
  req.onerror=()=>reject(req.error??Error('Migración personal inaccesible'));
  req.onblocked=()=>reject(Error('Cerrá las pestañas antiguas'));
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('cards','readonly'),store=tx.objectStore('cards');
   const keys=store.getAllKeys(),values=store.getAll();
   tx.oncomplete=()=>{db.close();resolve(keys.result.map((key,i)=>[key,values.result[i]]))};
   tx.onabort=()=>{db.close();reject(tx.error??Error('No se pudieron leer las correcciones antiguas'))};
  };
 });
}
let migration=null;
export async function migrateLegacyPersonalCards(factory=globalThis.indexedDB){
 if(!factory)throw Error('IndexedDB no disponible');
 // An in-flight invocation is shared; a failed migration remains retryable.
 if(factory===globalThis.indexedDB&&migration)return migration;
 const run=(async()=>{
  const source=await legacyRows(factory);
  const db=await openPersonalCardStore(factory);
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('media','readwrite'),store=tx.objectStore('media');
    let copied=0,problem;
    tx.oncomplete=()=>resolve(copied);
    tx.onabort=()=>reject(problem??tx.error??Error('Migración no confirmada'));
    for(const [key,value] of source){
     if(typeof key!=='string'||!value||!Number.isSafeInteger(value.version)||value.version<0){problem=Error('Corrección antigua inválida');tx.abort();break}
     const address=storageKey(key),get=store.get(address);
     get.onsuccess=()=>{if(get.result===undefined){store.put({...value,key},address);copied++}};
    }
   });
  }finally{db.close()}
 })();
 if(factory===globalThis.indexedDB){migration=run.catch(e=>{migration=null;throw e})}
 return run;
}
export async function readPersonalCard(key,factory=globalThis.indexedDB){
 if(typeof key!=='string'||!key)throw Error('Identidad inválida');
 await migrateLegacyPersonalCards(factory);
 const db=await openPersonalCardStore(factory);
 try{return await readStore(db,'media',storageKey(key))}finally{db.close()}
}
const snapshot=row=>({version:row.version,word:row.word??null,media:row.media??{},invalidated:row.invalidated??[]});
const updatedRow=(old,word,media,invalidated)=>({
 ...old,version:old.version+1,word,media,invalidated,
 history:[...(old.history??[]),snapshot(old)].slice(-5),verified:false
});
function archiveAndClear(state,key,oldWord,reason){
 const date=key.split('|')[0];
 const lesson=state.lessons.find(l=>l.date===date);
 const original=lesson?.words.find(w=>identity(date,w)===key);
 if(!original)throw Error('La carta ya no existe en la lección oficial');
 const ids=studyIds(date,original);
 state.personalArchivedProgress??=[];
 if(!Array.isArray(state.personalArchivedProgress))throw Error('Historial de reemplazos inválido');
 state.personalArchivedProgress.push({
  key,date,index:lesson.words.indexOf(original),word:oldWord.slice(),reason,
  cards:Object.fromEntries(Object.entries(state.cards).filter(([id])=>ids.includes(id))),
  history:state.history.filter(h=>ids.includes(h.id))
 });
 for(const id of ids)delete state.cards[id];
 state.history=state.history.filter(h=>!ids.includes(h.id));
}
function changesMeaning(a,b){return a&&b&&norm(a[0])!==norm(b[0])}
// Synchronous IndexedDB callbacks: no awaits are allowed between reads and writes.
async function mutate({key,expectedVersion,needsState=false,allOverrides=false,transform},factory=globalThis.indexedDB){
 if(typeof key!=='string'||!key||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw Error('Identidad inválida');
 await migrateLegacyPersonalCards(factory);
 const db=await openPersonalCardStore(factory);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(needsState?['media','state']:['media'],'readwrite');
  const store=tx.objectStore('media'),rowReq=store.get(storageKey(key));
  const stateReq=needsState?tx.objectStore('state').get('active'):null;
  const range=allOverrides?globalThis.IDBKeyRange?.bound(PREFIX,PREFIX+'\uffff'):null;
  if(allOverrides&&!range){tx.abort();return reject(Error('Índice de correcciones no disponible'))}
  const rowsReq=allOverrides?store.getAll(range):null;
  let error,result;
  const requests=[rowReq,...(stateReq?[stateReq]:[]),...(rowsReq?[rowsReq]:[])];
  let waiting=requests.length;
  const ready=()=>{
   if(--waiting)return;
   try{
    const old=rowReq.result??{version:0,word:null,media:{},invalidated:[],history:[]};
    if(old.version!==expectedVersion)throw Error('La carta cambió; abrila nuevamente');
    const raw=stateReq?.result;
    if(needsState&&typeof raw!=='string')throw Error('Progreso de estudio no disponible');
    const state=needsState?JSON.parse(raw):null;
    const overrides={};
    if(rowsReq)for(const row of rowsReq.result){if(row.key&&row.word)overrides[row.key]=row}
    const next=transform({old,state,overrides});
    if(!next?.row||next.row.version!==old.version+1)throw Error('Cambio personal inválido');
    store.put({...next.row,key},storageKey(key));
    if(needsState&&next.state)tx.objectStore('state').put(JSON.stringify(next.state),'active');
    result={...next,row:{...next.row,key}};
   }catch(e){error=e;tx.abort()}
  };
  for(const req of requests)req.onsuccess=ready;
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(error??tx.error??Error('Edición cancelada'));
 })}finally{db.close()}
}
export async function savePersonalMedia({key,role,blob,expectedVersion=0},factory){
 validatePersonalMedia(role,blob);
 const out=await mutate({key,expectedVersion,transform:({old})=>({
  row:updatedRow(old,old.word??null,{...old.media,[role]:blob},(old.invalidated??[]).filter(r=>r!==role))
 })},factory);
 return out.row;
}
export async function savePersonalCorrection({key,original,proposed,otherWords=[],expectedVersion,meaningConfirmed=false},factory){
 const out=await mutate({key,expectedVersion,allOverrides:true,transform:({old,overrides})=>{
  const others=otherWords.map(w=>{
   if(!Array.isArray(w))throw Error('Catálogo inválido');
   // Caller includes original signed rows; each matching override replaces it.
   return w;
  });
  const all=[...others,...Object.entries(overrides).filter(([k])=>k!==key).map(([,r])=>r.word)];
  const plan=planPersonalWordEdit({original:old.word??original,proposed,otherWords:all,mode:'correct'});
  if(plan.requiresMeaningConfirmation&&meaningConfirmed!==true)throw Error('Confirmá que se conserva el significado');
  const media={...old.media};for(const role of plan.invalidate)delete media[role];
  return {row:updatedRow(old,plan.word,media,[...new Set([...(old.invalidated??[]),...plan.invalidate])])};
 }},factory);
 return out.row;
}
export async function replacePersonalCard({key,date,index,proposed,expectedVersion,historicalWords=[]},factory){
 const out=await mutate({key,expectedVersion,needsState:true,allOverrides:true,transform:({old,state,overrides})=>{
  if(state.lessons.find(l=>l.date===date)?.words[index]===undefined||identity(date,state.lessons.find(l=>l.date===date).words[index])!==key)throw Error('Identidad de carta incorrecta');
  const historic=[...historicalWords,...(state.personalArchivedProgress??[]).map(x=>x.word)];
  const result=planIsolatedPersonalReplacement({state,date,index,proposed,overrides,historicalWords:historic});
  return {state:result.next,row:updatedRow(old,result.plan.word,{},['image','hebrew','spanish','example']),archived:result.next.personalArchivedProgress.at(-1)};
 }},factory);
 return out;
}
export async function restorePersonalMedia({key,expectedVersion,targetVersion},factory){
 const out=await mutate({key,expectedVersion,needsState:true,transform:({old,state})=>{
  const target=old.history?.find(v=>v.version===targetVersion);
  if(!target)throw Error('Versión no disponible');
  const date=key.split('|')[0],original=state.lessons.find(l=>l.date===date)?.words.find(w=>identity(date,w)===key);
  if(!original)throw Error('Carta original no disponible');
  const oldWord=old.word??original,nextWord=target.word??original;
  if(changesMeaning(oldWord,nextWord))archiveAndClear(state,key,oldWord,'restore');
  return {state,row:updatedRow(old,target.word??null,{...target.media},[...target.invalidated])};
 }},factory);
 return out.row;
}
export async function resetPersonalCard({key,expectedVersion},factory){
 const out=await mutate({key,expectedVersion,needsState:true,transform:({old,state})=>{
  const date=key.split('|')[0],original=state.lessons.find(l=>l.date===date)?.words.find(w=>identity(date,w)===key);
  if(!original)throw Error('Carta original no disponible');
  if(changesMeaning(old.word,original))archiveAndClear(state,key,old.word,'reset');
  return {state,row:updatedRow(old,null,{},[])};
 }},factory);
 return out.row;
}
