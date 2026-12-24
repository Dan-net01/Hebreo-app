const test=require('node:test');
const assert=require('node:assert/strict');
const {validateLesson}=require('./validate-lesson');
const lesson=()=>({title:'Prueba',date:'2030-01-01',words:[...'אבגדהוזחטיכלמנסעפצקר'].map((c,i)=>['בַּ'+c,'ejemplo '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','nota','בַּיִת','Casa'])});
const history=[{date:'2026-12-01',words:[['שָׁנָה','Año'],['פָּנִים','Cara / rostro'],['טוֹב','Bueno/a']]}];
test('blocks historical aliases and repeated translations within a new lesson',()=>{
 for(const text of ['  ROSTRO. ','Faz / cara','Ejemplo  1']){
  const l=lesson();l.words[0][1]=text;
  const v=validateLesson(l,history);
  assert.equal(v.ok,false);
  assert.ok(v.errors.some(e=>e.startsWith('Repeated Spanish')));
 }
});
test('does not turn gender suffixes or the letter ñ into duplicates',()=>{
 const l=lesson();l.words[0][1]='Malo/a';l.words[1][1]='ano';
 assert.deepEqual(validateLesson(l,history).errors,[]);
});
