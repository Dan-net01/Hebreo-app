import {mountPersonalCardMenu} from './personal-card-menu.js';
import {openPersonalMediaDialog} from './personal-media-dialog.js';
import {openPersonalWordDialog} from './personal-word-dialog.js';
import {personalCardKey,readPersonalCard,restorePersonalMedia,resetPersonalCard} from './personal-card-store.js';
export async function mountPersonalCardController({section,date,index,original,otherWords,onSaved}){
 if(typeof onSaved!=='function')throw Error('Se requiere actualización de carta');
 const key=personalCardKey(date,original[0]);
 const saved=async row=>onSaved(row);
 const media=role=>openPersonalMediaDialog({key,role,onSaved:saved});
 const chooseAudio=()=>{
  const dialog=document.createElement('dialog');
  const title=document.createElement('h3');title.textContent='Elegí el audio';dialog.append(title);
  for(const [role,label] of [['hebrew','Palabra hebrea'],['spanish','Traducción española'],['example','Ejemplo en hebreo']]){
   const b=document.createElement('button');b.textContent=label;b.type='button';
   b.onclick=async()=>{dialog.close();try{await media(role)}catch(e){alert(e.message)}};dialog.append(b);
  }
  const cancel=document.createElement('button');cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();dialog.append(cancel);
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 };
 const history=async()=>{
  const row=await readPersonalCard(key);
  if(!row?.history.length){alert('No hay versiones anteriores');return}
  const dialog=document.createElement('dialog'),title=document.createElement('h3');title.textContent='Historial de cambios';dialog.append(title);
  for(const version of [...row.history].reverse()){
   const b=document.createElement('button');b.textContent='Restaurar versión '+version.version;
   b.onclick=async()=>{if(!confirm('¿Restaurar esta versión?'))return;b.disabled=true;try{const updated=await restorePersonalMedia({key,expectedVersion:row.version,targetVersion:version.version});dialog.close();await saved(updated)}catch(e){alert(e.message);b.disabled=false}};dialog.append(b);
  }
  const cancel=document.createElement('button');cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();dialog.append(cancel);dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 };
 return mountPersonalCardMenu(section,{correct:()=>openPersonalWordDialog({key,date,index,original,otherWords,onSaved:saved,mode:'correct'}),replace:()=>openPersonalWordDialog({key,date,index,original,otherWords,onSaved:saved,mode:'replace'}),image:()=>media('image'),record:chooseAudio,audio:chooseAudio,history,restore:async()=>{
  const row=await readPersonalCard(key);
  if(!row){alert('La carta conserva su contenido original');return}
  if(!confirm('¿Restaurar palabra, imagen y audios originales? Tus cambios quedarán en el historial.'))return;
  await saved(await resetPersonalCard({key,expectedVersion:row.version}));
 }});
}
