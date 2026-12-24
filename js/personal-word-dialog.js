import {readPersonalCard,savePersonalCorrection,replacePersonalCard} from './personal-card-store.js';
export async function openPersonalWordDialog({key,date,index,original,otherWords,onSaved=()=>{},mode='correct'}){
 if(!['correct','replace'].includes(mode))throw Error('Modo de edición inválido');
 const row=await readPersonalCard(key),word=row?.word??original;
 const dialog=document.createElement('dialog'),form=document.createElement('form');
 const title=document.createElement('h3');title.textContent=mode==='replace'?'Reemplazar palabra':'Corregir palabra';form.append(title);
 const explanation=document.createElement('p');
 explanation.textContent=mode==='replace'
  ?'La palabra nueva debe conservar la categoría. El progreso de AMBOS mazos se archivará y las imágenes y grabaciones anteriores quedarán bloqueadas. La lección oficial no cambia.'
  :'La corrección conserva la identidad de la palabra. Los recursos que ya no correspondan quedarán pendientes de reemplazo.';
 form.append(explanation);
 const fields=['Hebreo con niqqud','Traducción al español','Categoría','Información gramatical','Ejemplo en hebreo','Traducción del ejemplo'];
 const inputs=fields.map((name,i)=>{
  const label=document.createElement('label');label.textContent=name;label.style.display='block';
  const input=document.createElement(i>=3?'textarea':'input');
  input.value=word[i];input.required=true;input.maxLength=2000;input.dir=i===0||i===4?'rtl':'auto';input.style.cssText='display:block;width:100%;box-sizing:border-box';
  if(i===2)input.readOnly=true;label.append(input);form.append(label);return input;
 });
 const label=document.createElement('label'),confirmed=document.createElement('input');confirmed.type='checkbox';
 label.append(confirmed,document.createTextNode(mode==='replace'
  ?' Entiendo que se archivará el progreso de los dos mazos y que tendré que estudiar esta palabra desde cero.'
  :' Confirmo que la corrección conserva el significado de esta palabra.'));
 const status=document.createElement('p');status.setAttribute('role','status');
 const save=document.createElement('button');save.type='submit';save.textContent=mode==='replace'?'Confirmar reemplazo':'Guardar corrección';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';
 let busy=false;
 const close=()=>{if(!busy){dialog.close();dialog.remove()}};
 cancel.onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;save.disabled=true;
  try{
   const proposed=inputs.map(x=>x.value.trim());
   let output;
   if(mode==='replace'){
    if(!confirmed.checked)throw Error('Confirmá el archivo del progreso de ambos mazos');
    output=await replacePersonalCard({key,date,index,proposed,expectedVersion:row?.version??0});
   }else{
    output=await savePersonalCorrection({key,original,proposed,otherWords,expectedVersion:row?.version??0,meaningConfirmed:confirmed.checked});
   }
   dialog.close();dialog.remove();
   await onSaved(output);
  }catch(error){status.textContent=error.message;status.focus?.()}
  finally{busy=false;save.disabled=false}
 };
 form.append(label,status,save,cancel);dialog.append(form);document.body.append(dialog);dialog.showModal();
}
