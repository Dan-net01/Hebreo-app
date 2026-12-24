// Pure planning only: callers must atomically persist the plan and progress changes.
const norm=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
export function planPersonalWordEdit({original,proposed,otherWords,mode}){
 if(!['correct','replace'].includes(mode)||!Array.isArray(otherWords))throw Error('Modo inválido');
 for(const w of [original,proposed]){
  if(!Array.isArray(w)||w.length!==6||w.some(s=>typeof s!=='string'||!s.trim()||s.length>2000))throw Error('Se requieren seis campos válidos');
  if(!/[\u05d0-\u05ea]/.test(w[0])||!/[\u05b0-\u05bb\u05c7]/.test(w[0]))throw Error('Se requiere hebreo con niqqud');
 }
 const before=norm(original[0]),after=norm(proposed[0]);
 if(!before||!after||otherWords.some(w=>!Array.isArray(w)||typeof w[0]!=='string'))throw Error('Catálogo inválido');
 if(otherWords.some(w=>norm(w[0])===after))throw Error('Palabra repetida');
 if(mode==='correct'&&before!==after)throw Error('Cambio de identidad: usá reemplazar palabra');
 if(mode==='replace'&&before===after)throw Error('El reemplazo debe ser una palabra nueva');
 if(original[2]!==proposed[2])throw Error('Conservá la categoría de la carta');
 const changed=original.map((s,i)=>s!==proposed[i]?i:-1).filter(i=>i>=0);
 if(!changed.length)throw Error('No hay cambios');
 const invalidate=mode==='replace'?['image','hebrew','spanish','example']:[
  ...(changed.includes(0)?['hebrew','image']:[]),
  ...(changed.includes(1)?['spanish','image']:[]),
  ...(changed.includes(4)||changed.includes(5)?['example']:[])
 ];
 return {word:proposed.slice(),mode,changed,invalidate:[...new Set(invalidate)],resetProgress:mode==='replace',requiresMeaningConfirmation:mode==='correct'&&(changed.includes(0)||changed.includes(1)),verified:false};
}
