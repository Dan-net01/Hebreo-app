import {decodePersonalMedia} from './personal-media-decode.js';
import {readPersonalCard,savePersonalMedia,validatePersonalMedia} from './personal-card-store.js';
import {startPersonalRecording} from './personal-audio-recorder.js';
export function createPersonalMediaEditor({key,role,factory,decode=decodePersonalMedia,record=startPersonalRecording,urls=URL}){
 if(!['image','hebrew','spanish','example'].includes(role))throw Error('Tipo de archivo inválido');
 if(typeof decode!=='function')throw Error('Se requiere comprobación de decodificación');
 let pending=null,url=null,version=null,recording=null,busy=false,closed=false;
 const clear=()=>{if(url)urls.revokeObjectURL(url);url=null;pending=null};
 const exclusive=async fn=>{if(closed||busy)throw Error('Editor ocupado o cerrado');busy=true;try{return await fn()}finally{busy=false}};
 const preview=async blob=>{
  clear();
  validatePersonalMedia(role,blob);
  if(await decode(role,blob)!==true)throw Error('Archivo no reproducible');
  if(closed)throw Error('Editor cerrado');
  url=urls.createObjectURL(blob);pending=blob;return url;
 };
 return {
  async load(){return exclusive(async()=>{if(pending||recording)throw Error('Finalizá la edición primero');const row=await readPersonalCard(key,factory);version=row?.version??0;return row})},
  async choose(blob){return exclusive(()=>{if(recording)throw Error('Finalizá la grabación primero');return preview(blob)})},
  async start(){return exclusive(async()=>{
   if(role==='image'||recording)throw Error('Grabación no disponible');
   clear();
   const active=await record();
   if(closed){active.cancel();throw Error('Editor cerrado')}
   recording=active;return true;
  })},
  async stop(){return exclusive(async()=>{if(!recording)throw Error('No hay grabación');const active=recording;recording=null;return preview(await active.stop())})},
  async save({confirmed=false}={}){return exclusive(async()=>{
   if(confirmed!==true)throw Error('Confirmá la vista previa antes de guardar');
   if(!pending||version===null||recording)throw Error('Prepará y escuchá o visualizá el archivo primero');
   const row=await savePersonalMedia({key,role,blob:pending,expectedVersion:version},factory);
   version=row.version;clear();return row;
  })},
  close(){if(busy)throw Error('Esperá a que termine la operación');closed=true;try{recording?.cancel()}finally{recording=null;clear()}}
 };
}
