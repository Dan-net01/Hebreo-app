const actions=[
 ['correct','Editar palabra'],['replace','Reemplazar palabra'],
 ['image','Cambiar imagen'],['record','Grabar audio'],
 ['audio','Reemplazar audio'],['history','Historial de cambios'],['restore','Restaurar original']
];
export function mountPersonalCardMenu(section,handlers){
 if(!(section instanceof HTMLElement)||!handlers)throw Error('Carta inválida');
 const root=document.createElement('div');
 root.style.cssText='position:absolute;top:8px;right:8px;z-index:5;text-align:left;direction:ltr';
 if(getComputedStyle(section).position==='static')section.style.position='relative';
 const trigger=document.createElement('button');
 trigger.type='button';trigger.textContent='⋮';trigger.setAttribute('aria-label','Opciones de carta');
 trigger.setAttribute('aria-expanded','false');trigger.style.cssText='min-width:44px;min-height:44px;font-size:26px;padding:0 10px';
 const panel=document.createElement('div');
 panel.hidden=true;panel.style.cssText='position:absolute;right:0;top:100%;width:min(245px,75vw);background:Canvas;color:CanvasText;border:1px solid GrayText;border-radius:10px;padding:6px;box-shadow:0 6px 20px #0003';
 const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false')};
 for(const [id,label] of actions){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.style.cssText='display:block;width:100%;text-align:left;min-height:44px';
  button.disabled=typeof handlers[id]!=='function';
  button.addEventListener('click',e=>{e.stopPropagation();close();Promise.resolve().then(()=>handlers[id]()).catch(error=>{if(typeof handlers.error==='function')handlers.error(error);else alert(error.message)})});
  panel.append(button);
 }
 trigger.addEventListener('click',e=>{e.stopPropagation();panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden))});
 root.addEventListener('click',e=>e.stopPropagation());
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();trigger.focus()}});
 const outside=e=>{if(!root.contains(e.target))close()};
 document.addEventListener('pointerdown',outside);
 root.append(trigger,panel);section.append(root);
 return ()=>{document.removeEventListener('pointerdown',outside);root.remove()};
}
