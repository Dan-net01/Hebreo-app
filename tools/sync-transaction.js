'use strict';
const normalize = s => s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
function validate(l, strict) {
  if (!l || typeof l.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(l.date) || !Number.isFinite(Date.parse(l.date)) || new Date(l.date).toISOString().slice(0,10)!==l.date || typeof l.title !== 'string' || !l.title.trim() || !Array.isArray(l.words) || !l.words.length || (strict && l.words.length!==20)) throw Error('Invalid lesson');
  const counts={Sustantivo:0,Adjetivo:0,Verbo:0};
  for(const w of l.words){
    if(!Array.isArray(w)||w.length<2||w.length>6||w.some(s=>typeof s!=='string')||!normalize(w[0])||!w[1].trim())throw Error('Invalid word');
    if(strict){
      if(w.length!==6||w.some(s=>!s.trim())||!Object.hasOwn(counts,w[2]))throw Error('Invalid new word');
      counts[w[2]]++;
    }
  }
  if(strict&&(counts.Sustantivo!==10||counts.Adjetivo!==5||counts.Verbo!==5))throw Error('Invalid category counts');
}
function prepareSync(db,payload){
  if(!db||db.version!==1||!Array.isArray(db.lessons)||!db.cards||typeof db.cards!=='object'||Array.isArray(db.cards)||!Array.isArray(db.history))throw Error('Invalid local state');
  if(!payload||payload.schema!==1||!Array.isArray(payload.lessons))throw Error('Invalid payload');
  const next=structuredClone(db), dates=new Map(), words=new Set(), incoming=new Set();
  for(const l of next.lessons){
    validate(l,false);
    if(dates.has(l.date))throw Error('Duplicate local date');
    dates.set(l.date,l);
    for(const w of l.words)words.add(normalize(w[0]));
  }
  let added=0;
  for(const l of payload.lessons){
    validate(l,false);
    if(incoming.has(l.date))throw Error('Duplicate incoming date');
    incoming.add(l.date);
    if(dates.has(l.date)){
      const old=dates.get(l.date);
      if(old.title!==l.title||JSON.stringify(old.words)!==JSON.stringify(l.words))throw Error('Existing lesson conflict: '+l.date);
      continue;
    }
    validate(l,true);
    for(const w of l.words){
      const k=normalize(w[0]);
      if(words.has(k))throw Error('Duplicate word: '+w[0]);
      words.add(k);
    }
    next.lessons.push(structuredClone(l));dates.set(l.date,l);added++;
  }
  if(added)next.lessons.sort((a,b)=>a.date.localeCompare(b.date));
  return {next,added};
}
function commitSync(db,payload,storage,key){
  const result=prepareSync(db,payload);
  if(result.added){
    const previous=storage.getItem(key);
    if(previous!==JSON.stringify(db))throw Error('Local state changed or not persisted');
    storage.setItem(key,JSON.stringify(result.next));
  }
  return result;
}
module.exports={prepareSync,commitSync};
