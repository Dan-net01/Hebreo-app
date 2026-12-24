const normalize=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').trim();
const ids=(date,w)=>['he','es'].map(d=>date+'|'+encodeURIComponent(normalize(w[0]))+'|'+d);
export function prepareRevisionProgress({state,lesson,index,revision}){
 if(!state||!Array.isArray(state.lessons)||!state.cards||!Array.isArray(state.history)||!Number.isSafeInteger(index)||index<0||index>=20||!Number.isSafeInteger(revision)||revision<2)throw Error('Invalid revision progress input');
 const prior=state.lessons.find(l=>l.date===lesson.date);
 if(!prior||prior.words.length!==20||lesson.words.length!==20||prior.title!==lesson.title)throw Error('Original lesson missing');
 if(prior.words.some((w,i)=>i!==index&&JSON.stringify(w)!==JSON.stringify(lesson.words[i])))throw Error('Unrelated word changed');
 const old=prior.words[index],fresh=lesson.words[index];
 if(old[2]!==fresh[2]||normalize(old[0])===normalize(fresh[0]))throw Error('Invalid replacement');
 if(state.lessons.some(l=>l.words.some(w=>normalize(w[0])===normalize(fresh[0]))))throw Error('Duplicate replacement');
 const removed=new Set(ids(lesson.date,old)),added=ids(lesson.date,fresh);
 if(added.some(id=>Object.hasOwn(state.cards,id)||state.history.some(h=>h.id===id)))throw Error('Replacement already has progress');
 const next=structuredClone(state);
 next.revisionArchive??=[];
 if(!Array.isArray(next.revisionArchive)||next.revisionArchive.some(a=>a.date===lesson.date&&a.revision===revision))throw Error('Revision archive conflict');
 next.revisionArchive.push({date:lesson.date,revision,word:structuredClone(old),cards:Object.fromEntries(Object.entries(next.cards).filter(([id])=>removed.has(id))),history:next.history.filter(h=>removed.has(h.id))});
 for(const id of removed)delete next.cards[id];
 next.history=next.history.filter(h=>!removed.has(h.id));
 next.lessons[next.lessons.findIndex(l=>l.date===lesson.date)]=structuredClone(lesson);
 return next;
}
