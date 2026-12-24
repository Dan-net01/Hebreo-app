import {planPersonalWordEdit} from './personal-word-plan.js';
// Personal replacements NEVER mutate signed lesson text. All active overrides
// live under stable original identities; FSRS remains in the signed state DB.
const norm=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
export const identity=(date,w)=>date+'|'+encodeURIComponent(norm(w[0]));
export const studyIds=(date,w)=>['he','es'].map(d=>identity(date,w)+'|'+d);
export function planIsolatedPersonalReplacement({state,date,index,proposed,overrides={},historicalWords=[]}){
 if(!state||!Array.isArray(state.lessons)||!state.cards||!Array.isArray(state.history)||!Array.isArray(historicalWords)||!Number.isSafeInteger(index)||index<0)throw Error('Estado de estudio inválido');
 const lesson=state.lessons.find(l=>l.date===date);
 const original=lesson?.words[index];
 if(!original)throw Error('Carta original inexistente');
 const key=identity(date,original),prior=overrides[key]??null;
 const effective=prior?.word??original;
 const all=state.lessons.flatMap(l=>l.words.filter(w=>w!==original).map(w=>overrides[identity(l.date,w)]?.word??w));
 const plan=planPersonalWordEdit({original:effective,proposed,otherWords:all.concat(historicalWords),mode:'replace'});
 // The old stable IDs are intentionally never repurposed as the new meaning.
 const removed=studyIds(date,original);
 const oldCards=Object.fromEntries(Object.entries(state.cards).filter(([id])=>removed.includes(id)));
 const oldHistory=state.history.filter(h=>removed.includes(h.id));
 const next=structuredClone(state);
 next.personalArchivedProgress??=[];
 if(!Array.isArray(next.personalArchivedProgress))throw Error('Archivo corrupto');
 next.personalArchivedProgress.push({key,date,index,word:effective.slice(),cards:oldCards,history:oldHistory});
 for(const id of removed)delete next.cards[id];
 next.history=next.history.filter(h=>!removed.includes(h.id));
 // Detect progress already attached to the requested identity, including prior
 // signed releases. We do not delete or transfer those cards.
 const added=studyIds(date,proposed);
 if(added.some(id=>Object.hasOwn(state.cards,id)||state.history.some(h=>h.id===id)))throw Error('La palabra nueva ya tiene historial');
 return {next,plan,key,removed,added};
}
