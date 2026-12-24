import {planPersonalWordEdit} from './personal-word-plan.js';
const norm=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
const ids=(date,w)=>['he','es'].map(d=>date+'|'+encodeURIComponent(norm(w[0]))+'|'+d);
// Pure operation on an effective personal study snapshot, never a signed catalog.
export function preparePersonalReplacement({state,date,index,proposed,historicalWords=[]}){
 if(!state||!Array.isArray(state.lessons)||!state.cards||!Array.isArray(state.history)||!Number.isInteger(index)||index<0||!Array.isArray(historicalWords))throw Error('Estado inválido');
 const lesson=state.lessons.find(l=>l.date===date),original=lesson?.words[index];
 if(!original)throw Error('Carta no encontrada');
 const otherWords=state.lessons.flatMap(l=>l.words.filter((w,i)=>l.date!==date||i!==index)).concat(historicalWords);
 const plan=planPersonalWordEdit({original,proposed,otherWords,mode:'replace'});
 const removed=new Set(ids(date,original)),added=ids(date,proposed);
 if(added.some(id=>Object.hasOwn(state.cards,id)||state.history.some(h=>h.id===id)))throw Error('La nueva palabra ya tiene progreso');
 const next=structuredClone(state);
 next.personalReplacementArchive??=[];
 if(!Array.isArray(next.personalReplacementArchive))throw Error('Historial inválido');
 next.personalReplacementArchive.push({date,index,word:original.slice(),cards:Object.fromEntries(Object.entries(next.cards).filter(([id])=>removed.has(id))),history:next.history.filter(h=>removed.has(h.id))});
 for(const id of removed)delete next.cards[id];
 next.history=next.history.filter(h=>!removed.has(h.id));
 next.lessons.find(l=>l.date===date).words[index]=plan.word;
 return {state:next,plan,removed:[...removed],added};
}
