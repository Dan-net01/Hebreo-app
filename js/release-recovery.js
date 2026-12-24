function parse(raw){
 const s=JSON.parse(raw);
 if(s?.version!==1||!Array.isArray(s.lessons)||!s.cards||typeof s.cards!=='object'||Array.isArray(s.cards)||!Array.isArray(s.history))throw Error('Invalid recovery state');
 return s;
}
export function recoverMissingLessons({db,date,expectedState}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||typeof expectedState!=='string')throw Error('Invalid recovery request');
 parse(expectedState);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','backups'],'readwrite'),state=tx.objectStore('state'),backups=tx.objectStore('backups');
  let reason,added=0;
  tx.oncomplete=()=>resolve({added,progressPreserved:true});
  tx.onabort=()=>reject(reason||tx.error||Error('Recovery rolled back'));
  const current=state.get('active');
  current.onsuccess=()=>{
   try{
    if(current.result!==expectedState)throw Error('Current state changed');
    const old=backups.get(date);
    old.onsuccess=()=>{
     try{
      const active=parse(current.result),backup=parse(old.result);
      const dates=new Map(active.lessons.map(l=>[l.date,l]));
      const normalize=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').trim();
      const words=new Set(active.lessons.flatMap(l=>l.words.map(w=>normalize(w[0]))));
      for(const lesson of backup.lessons){
       if(dates.has(lesson.date)){
        if(JSON.stringify(dates.get(lesson.date))!==JSON.stringify(lesson))throw Error('Conflicting lesson: '+lesson.date);
        continue;
       }
       if(!/^\d{4}-\d{2}-\d{2}$/.test(lesson.date)||!Array.isArray(lesson.words)||!lesson.words.length)throw Error('Invalid historical lesson');
       for(const w of lesson.words){const k=normalize(w[0]);if(!k||words.has(k))throw Error('Duplicate recovery word');words.add(k);}
       active.lessons.push(lesson);dates.set(lesson.date,lesson);added++;
      }
      if(added){backups.add(current.result,'recovery-'+crypto.randomUUID());active.lessons.sort((a,b)=>a.date.localeCompare(b.date));state.put(JSON.stringify(active),'active');}
     }catch(e){reason=e;tx.abort();}
    };
   }catch(e){reason=e;tx.abort();}
  };
 });
}
