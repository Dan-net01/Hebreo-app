import {identity,studyIds} from './personal-replacement-safe.js';
import {validatePersonalMedia} from './personal-card-store.js';
import {decodePersonalMedia} from './personal-media-decode.js';

const prefix='personal-card|';
const range=()=>IDBKeyRange.bound(prefix,prefix+'\uffff');
const roles=['image','hebrew','spanish','example'];
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
const textBytes=s=>new TextEncoder().encode(s);
function check(ok,message='Copia personal inválida'){if(!ok)throw Error(message)}
function snapshot(db){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','media'],'readonly');
  const state=tx.objectStore('state').get('active'),rows=tx.objectStore('media').getAll(range());
  tx.oncomplete=()=>resolve({raw:state.result,rows:rows.result});
  tx.onabort=()=>reject(tx.error||Error('Lectura cancelada'));
 });
}
function versions(row){return [row,...row.history]}
function record(bytes){
 const view=new DataView(new ArrayBuffer(4));view.setUint32(0,bytes);return view.buffer;
}
// Binary attachments are deduplicated across history. No base64 expansion on a phone.
export async function exportPersonal(db){
 const {raw,rows}=await snapshot(db);
 const state=JSON.parse(raw),assets=[],parts=[],seen=new Map();
 for(const row of rows){
  for(const entry of versions(row)){
   for(const [role,blob] of Object.entries(entry.media)){
    validatePersonalMedia(role,blob);
    const sha=await digest(await blob.arrayBuffer()),key=blob.type+'/'+sha;
    if(!seen.has(key)){
     seen.set(key,parts.length);parts.push(blob);
     assets.push({size:blob.size,type:blob.type,sha});
    }
    entry.media[role]=seen.get(key);
   }
  }
 }
 const metadata=textBytes(JSON.stringify({format:'alef-personal-1',created:new Date().toISOString(),
  lessons:state.lessons,cards:state.cards,history:state.history,archive:state.personalArchivedProgress??[],rows,assets}));
 check(metadata.length<=16*1024*1024,'El índice de la copia supera 16 MB');
 return new Blob([record(metadata.length),await digest(metadata),metadata,...parts],{type:'application/octet-stream'});
}
async function unpack(file){
 const size=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
 check(size>0&&size<=16*1024*1024&&size+68<=file.size);
 const bytes=await file.slice(68,68+size).arrayBuffer();
 check(await digest(bytes)===await file.slice(4,68).text(),'El índice de la copia está dañado');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 check(data.format==='alef-personal-1'&&Array.isArray(data.assets)&&Array.isArray(data.rows)&&Array.isArray(data.archive));
 let offset=68+size;
 const blobs=[];
 for(const a of data.assets){
  check(Number.isSafeInteger(a.size)&&a.size>0&&a.size<=10485760&&offset+a.size<=file.size&&typeof a.type==='string');
  const blob=file.slice(offset,offset+a.size,a.type);
  const buf=await blob.arrayBuffer();
  check(await digest(buf)===a.sha,'Archivo multimedia dañado');
  blobs.push(new Blob([buf],{type:a.type}));offset+=a.size;
 }
 check(offset===file.size);
 const decoded=new Set();
 for(const row of data.rows){
  check(Array.isArray(row.history)&&row.history.length<=5&&Number.isSafeInteger(row.version)&&row.version>0);
  const numbers=new Set();
  for(const v of versions(row)){
   check(Number.isSafeInteger(v.version)&&v.version>=0&&v.version<=row.version&&!numbers.has(v.version));
   numbers.add(v.version);
   check(v.word===null||(Array.isArray(v.word)&&v.word.length===6&&v.word.every(t=>typeof t==='string'&&t.trim()&&t.length<=2000)));
   check(v.media&&typeof v.media==='object'&&!Array.isArray(v.media)&&Array.isArray(v.invalidated)&&v.invalidated.every(r=>roles.includes(r)));
   for(const [role,index] of Object.entries(v.media)){
    check(roles.includes(role)&&!v.invalidated.includes(role)&&Number.isSafeInteger(index));
    const blob=blobs[index];
    validatePersonalMedia(role,blob);
    if(!decoded.has(index)){
     check(await decodePersonalMedia(role,blob),'No se pudo decodificar un recurso personal');
     decoded.add(index);
    }
    v.media[role]=blob;
   }
  }
  row.verified=false;
 }
 check(decoded.size===blobs.length);
 return data;
}
export async function restorePersonal(db,file,validateProgress,approve){
 const {raw,rows}=await snapshot(db),state=JSON.parse(raw);
 check(!rows.length&&!Object.keys(state.cards).length&&!state.history.length&&!state.personalArchivedProgress?.length,
  'Para proteger tus datos, recuperá esta copia en un perfil sin progreso ni ediciones.');
 const data=await unpack(file);
 validateProgress(data.cards,data.history);
 const lessons=new Map(state.lessons.map(l=>[l.date,l]));
 check(Array.isArray(data.lessons)&&data.lessons.length>0);
 const words=new Map(),ids=new Set();
 for(const l of data.lessons){
  check(JSON.stringify(lessons.get(l.date))===JSON.stringify(l),'Falta la lección original de '+l.date+'. Sincronizá primero.');
  for(const w of l.words){
   words.set(identity(l.date,w),w);
   for(const id of studyIds(l.date,w))ids.add(id);
  }
 }
 check(Object.keys(data.cards).every(k=>ids.has(k))&&data.history.every(h=>ids.has(h.id)));
 const keys=new Set();
 const norm=w=>w[0].normalize('NFKD').replace(/\p{M}/gu,'').trim();
 const used=new Set(state.lessons.flatMap(l=>l.words.map(norm)));
 for(const row of data.rows){
  const original=words.get(row.key);
  check(original&&!keys.has(row.key));keys.add(row.key);
  for(const v of versions(row))if(v.word)check(v.word[2]===original[2]&&/[א-ת]/.test(v.word[0]));
  if(row.word&&norm(original)!==norm(row.word)){
   check(!used.has(norm(row.word)),'El reemplazo personal coincide con otra palabra');used.add(norm(row.word));
  }
 }
 for(const old of data.archive){
  check(typeof old.key==='string'&&Array.isArray(old.word)&&old.word.length===6&&old.word.every(t=>typeof t==='string'));
  validateProgress(old.cards,old.history);
 }
 if(!await approve({ratings:data.history.length,edits:keys.size,files:data.assets.length}))return false;
 state.cards=data.cards;state.history=data.history;state.personalArchivedProgress=data.archive;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','media','backups'],'readwrite');
  const dataStore=tx.objectStore('state'),media=tx.objectStore('media');
  const current=dataStore.get('active'),count=media.count(range());
  let error;
  count.onsuccess=()=>{
   try{
    check(current.result===raw&&!count.result,'Otra pestaña modificó los datos');
    tx.objectStore('backups').add(raw,'personal-restore|'+crypto.randomUUID());
    for(const row of data.rows)media.add(row,prefix+row.key);
    dataStore.put(JSON.stringify(state),'active');
   }catch(e){error=e;tx.abort()}
  };
  tx.oncomplete=()=>resolve(true);
  tx.onabort=()=>reject(error||tx.error||Error('Restauración cancelada'));
 });
}
