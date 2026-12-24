import {readPersonalCard,savePersonalCorrection} from './personal-card-store.js';
export async function openPersonalWordDialog({key,original,otherWords,onSaved=()=>{}}){
 const row=await readPersonalCard(key);
 const word=row?.word??original;
 const dialog=document.createElement('dialog');
 const form=document.createElement('form');
 const title=document.createElement('h3');title.textContent='Editar palabra';form.append(title);
 const fields=['Hebreo con niqqud','Traducción al español','Categoría','Información gramatical','Ejemplo en hebreo','Traducción del ejemplo'];
 const inputs=fields.map((name,i)=>{
  const label=document.createElement('label');label.textContent=name;label.style.display='block';
  const input=document.createElement(i>=3?'textarea':'input');input.value=word[i];input.required=true;input.maxLength=2000;input.dir=i===0||i===4?'rtl':'auto';input.style.cssText='display:block;width:100%;box-sizing:border-box';
  if(i===2)input.readOnly=true;
  label.append(input);form.append(label);return input;
 });
 const label=document.createElement('label'),confirm=document.createElement('input');confirm.type='checkbox';label.append(confirm,document.createTextNode(' Confirmo que la corrección conserva la identidad y el significado de la palabra.'));
 const status=document.createElement('p');status.setAttribute('role','status');
 const save=document.createElement('button');save.type='submit';save.textContent='Guardar corrección';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';
 let busy=false;
 const close=()=>{if(!busy){dialog.close();dialog.remove()}};
 cancel.onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;busy=true;save.disabled=true;
  try{
   const updated=await savePersonalCorrection({key,original,proposed:inputs.map(x=>x.value.trim()),otherWords,expectedVersion:row?.version??0,meaningConfirmed:confirm.checked});
   dialog.close();dialog.remove();await onSaved(updated);
  }catch(e){status.textContent=e.message}
  finally{busy=false;save.disabled=false}
 };
 form.append(label,status,save,cancel);dialog.append(form);document.body.append(dialog);dialog.showModal();
}
