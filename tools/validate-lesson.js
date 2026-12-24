'use strict';
const normalize = s => s.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[־–—-]/g,' ').replace(/\s+/g,' ').trim();
// Compare declared Spanish alternatives. Preserve ñ and lexical accents.
// A short gender suffix such as /a is not a separate translation.
function glosses(text){
 if(typeof text!=='string')return [];
 return [...new Set(text.normalize('NFC').toLocaleLowerCase('es')
  .split(/[/;|]/u).map(t=>t.trim().replace(/\s+/gu,' ').replace(/[.!?]+$/u,''))
  .filter((t,i)=>t&&(i===0||!['a','o','as','os'].includes(t))))];
}
function validateLesson(lesson, historical) {
 const errors=[], warnings=[], seen=new Set(historical.flatMap(l=>l.words.map(w=>normalize(w[0]))));
 const spanish=new Set(historical.flatMap(l=>l.words.flatMap(w=>glosses(w[1]))));
 const counts={Sustantivo:0,Adjetivo:0,Verbo:0};
 if(!lesson || !Array.isArray(lesson.words)) return {ok:false,errors:['Invalid lesson'],warnings};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(lesson.date)||!Number.isFinite(Date.parse(lesson.date))||new Date(lesson.date+'T00:00:00Z').toISOString().slice(0,10)!==lesson.date||!lesson.title?.trim())errors.push('Invalid date or title');
 if(historical.some(l=>l.date===lesson.date))errors.push('Date already exists');
 if(lesson.words.length!==20)errors.push('Expected 20 words');
 for(const w of lesson.words){
 if(!Array.isArray(w)||w.length!==6||w.some(x=>typeof x!=='string'||!x.trim())){errors.push('Invalid word fields');continue;}
 const k=normalize(w[0]);if(!/[א-ת]/.test(k)||!/[\u05b0-\u05bb\u05c7]/.test(w[0]))errors.push('Missing Hebrew or niqqud: '+w[0]);
 if(seen.has(k))errors.push('Duplicate: '+w[0]);seen.add(k);
 if(Object.hasOwn(counts,w[2]))counts[w[2]]++;else errors.push('Invalid category: '+w[2]);
 const translations=glosses(w[1]);
 if(!translations.length)errors.push('Missing Spanish translation');
 for(const translation of translations){
  if(spanish.has(translation))errors.push('Repeated Spanish translation: '+translation);
  spanish.add(translation);
 }
 }
 for(const [cat,n] of Object.entries({Sustantivo:10,Adjetivo:5,Verbo:5}))if(counts[cat]!==n)errors.push(cat+': expected '+n+', got '+counts[cat]);
 return {ok:errors.length===0,errors,warnings,counts};
}
if(typeof module!=='undefined')module.exports={normalize,validateLesson,glosses};
