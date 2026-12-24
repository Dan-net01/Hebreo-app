import {stageSignedRelease,verifyReleaseManifest} from './signed-release.js';
import {readActiveState} from './verified-state.js';
import {commitVerifiedRelease,repairVerifiedMedia} from './release-storage.js';
const normalize=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').trim();
export async function installVerifiedRelease({db,envelope,trustedPublicKey,fetchAsset}){
 const expectedState=await readActiveState(db),state=JSON.parse(expectedState);
 if(state.version!==1||!Array.isArray(state.lessons)||!state.cards||!Array.isArray(state.history))throw Error('Invalid active state');
 const payload=await verifyReleaseManifest({envelope,trustedPublicKey});
 const download=async()=> (await stageSignedRelease({envelope,trustedPublicKey,fetchAsset})).media;
 const lesson=payload.lessons[0];
 if(typeof lesson.title!=='string'||!lesson.title.trim()||!Number.isFinite(Date.parse(lesson.date))||new Date(lesson.date).toISOString().slice(0,10)!==lesson.date)throw Error('Invalid release date or title');
 const existing=state.lessons.find(l=>l.date===lesson.date);
 if(existing){if(JSON.stringify(existing)!==JSON.stringify(lesson))throw Error('Existing lesson conflict');if(JSON.stringify(state.releaseManifests?.[lesson.date])!==JSON.stringify(envelope))throw Error('Existing signed manifest conflict');const media=await download();await repairVerifiedMedia({db,expectedState,media});return {added:0,repaired:media.length};}
 const known=new Set(state.lessons.flatMap(l=>l.words.map(w=>normalize(w[0]))));
 const counts={Sustantivo:0,Adjetivo:0,Verbo:0};
 const roles=new Set(['daily']);
 for(const w of lesson.words){
 if(!Array.isArray(w)||w.length!==6||w.some(s=>typeof s!=='string'||!s.trim())||!Object.hasOwn(counts,w[2]))throw Error('Invalid word');
 const k=normalize(w[0]);if(!k||known.has(k))throw Error('Duplicate word');known.add(k);counts[w[2]]++;
 for(const role of ['image','hebrew','spanish','example'])roles.add(k+':'+role);
 }
 if(counts.Sustantivo!==10||counts.Adjetivo!==5||counts.Verbo!==5)throw Error('Invalid category counts');
 for(const a of payload.assets){
 if(a.role==='image'?!/\.(png|jpe?g|webp)$/.test(a.path):!a.path.endsWith('.mp3'))throw Error('Media role/type mismatch');
 const k=a.role==='daily'?'daily':normalize(a.word)+':'+a.role;if(!roles.delete(k))throw Error('Unexpected asset role');}
 if(roles.size)throw Error('Missing asset roles');
 // Preserve the authenticated role/path/hash mapping in the same atomic state update.
 if(state.releaseManifests!==undefined&&(!state.releaseManifests||typeof state.releaseManifests!=='object'||Array.isArray(state.releaseManifests)))throw Error('Invalid media catalog');
 state.releaseManifests??={};
 if(Object.hasOwn(state.releaseManifests,lesson.date))throw Error('Existing media catalog conflict');
 state.releaseManifests[lesson.date]=envelope;
 state.lessons.push(lesson);state.lessons.sort((a,b)=>a.date.localeCompare(b.date));
 const media=await download();
 await commitVerifiedRelease({db,expectedState,nextState:JSON.stringify(state),media,date:lesson.date});
 return {added:1,date:lesson.date};
}
