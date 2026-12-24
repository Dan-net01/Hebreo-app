import {createPersonalMediaEditor} from './personal-media-editor.js';
export async function openPersonalMediaDialog({key,role,onSaved=()=>{}}){
 const editor=createPersonalMediaEditor({key,role});
 await editor.load();
 const dialog=document.createElement('dialog');
 const heading=document.createElement('h3');heading.textContent=role==='image'?'Cambiar imagen':'Editar audio';
 const file=document.createElement('input');file.type='file';file.accept=role==='image'?'image/png,image/jpeg,image/webp':'audio/*';
 const preview=document.createElement(role==='image'?'img':'audio');
 preview.hidden=true;preview.style.maxWidth='100%';if(role!=='image')preview.controls=true;
 const status=document.createElement('p');status.setAttribute('role','status');
 const button=(label)=>{const b=document.createElement('button');b.type='button';b.textContent=label;return b};
 const save=button('Confirmar y guardar'),close=button('Cancelar'),record=button('Grabar'),stop=button('Finalizar grabación');
 save.disabled=true;stop.disabled=true;
 let busy=false,recording=false;
 const run=async fn=>{if(busy)return;busy=true;try{await fn()}catch(e){status.textContent=e.message}finally{busy=false}};
 const show=url=>{preview.src=url;preview.hidden=false;save.disabled=false;status.textContent='Revisá el contenido antes de guardar.'};
 file.onchange=()=>run(async()=>{if(recording)return;save.disabled=true;preview.hidden=true;if(file.files[0])show(await editor.choose(file.files[0]))});
 record.onclick=()=>run(async()=>{save.disabled=true;preview.hidden=true;await editor.start();recording=true;file.disabled=true;record.disabled=true;stop.disabled=false;status.textContent='Grabando (máximo 30 segundos)…'});
 stop.onclick=()=>run(async()=>{try{show(await editor.stop())}finally{recording=false;file.disabled=false;record.disabled=false;stop.disabled=true}});
 const dismiss=()=>{if(busy)return;editor.close();dialog.close();dialog.remove()};
 close.onclick=dismiss;dialog.oncancel=e=>{e.preventDefault();dismiss()};
 save.onclick=()=>run(async()=>{const row=await editor.save({confirmed:true});editor.close();dialog.close();dialog.remove();await onSaved(row)});
 dialog.append(heading,file,preview,status);
 if(role!=='image')dialog.append(record,stop);
 dialog.append(save,close);document.body.append(dialog);dialog.showModal();
}
